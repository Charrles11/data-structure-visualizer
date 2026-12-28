// Cloudflare serves existing files before calling this handler.
export function isAssetPath(pathname) {
  try {
    const path = decodeURIComponent(pathname)
    return /^\/+assets(?:\/|$)/i.test(path) || path.includes('.')
  } catch {
    return true
  }
}

function assetError(request, env, status = 404) {
  return new Response(
    request.method === 'HEAD'
      ? null
      : status === 404
        ? 'Not Found'
        : 'Asset temporarily unavailable',
    {
      status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        'X-Tuzhan-Version': env.CF_VERSION_METADATA?.id || 'local',
      },
    },
  )
}

export default {
  async fetch(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    }
    const { pathname, origin } = new URL(request.url)
    // Only asset-first misses reach this branch. Retry the exact hashed path once,
    // never substitute another build or an SPA document for executable code.
    if (/^\/assets\/[\w.-]+-[\w-]{8}\.(js|css)$/.test(pathname)) {
      await new Promise((resolve) => setTimeout(resolve, 250))
      // ASSETS 可能拒绝请求或一直不返回。即使绑定忽略 signal，也要结束本次补查。
      const controller = new AbortController()
      let timer
      let asset
      try {
        const deadline = new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort()
            reject(new Error('asset timeout'))
          }, 2500)
        })
        asset = await Promise.race([
          env.ASSETS.fetch(new URL(pathname, origin), {
            method: request.method,
            redirect: 'manual',
            signal: controller.signal,
          }),
          deadline,
        ])
      } catch {
        return assetError(request, env, controller.signal.aborted ? 504 : 502)
      } finally {
        clearTimeout(timer)
      }
      const expected = pathname.endsWith('.js')
        ? /^(application|text)\/javascript(?:;|$)/i
        : /^text\/css(?:;|$)/i
      if (asset.status === 200 && expected.test(asset.headers.get('content-type') || '')) {
        const recovered = new Response(asset.body, { headers: asset.headers })
        recovered.headers.set('X-Tuzhan-Recovered', '1')
        recovered.headers.set('X-Tuzhan-Version', env.CF_VERSION_METADATA?.id || 'local')
        recovered.headers.set('X-Content-Type-Options', 'nosniff')
        return recovered
      }
      if (asset.status >= 500) return assetError(request, env, asset.status)
      return assetError(request, env)
    }
    const accept = request.headers.get('Accept') || '*/*'
    const dest = request.headers.get('Sec-Fetch-Dest')
    if (
      isAssetPath(pathname) ||
      (dest && !['document', 'iframe', 'empty'].includes(dest)) ||
      !/text\/html|\*\/\*/i.test(accept)
    ) {
      return assetError(request, env)
    }

    // Keep query, history and the Vue not-found page at the requested URL.
    const known = /^\/(?:about|editor|practice|lab\/bfs|algorithms\/[^/]+\/[^/]+)\/?$/i.test(
      pathname,
    )
    if (!known && !/text\/html/i.test(accept)) return assetError(request, env)
    const index = await env.ASSETS.fetch(new URL('/', origin), { method: request.method })
    if (!index.ok) return index
    const response = new Response(index.body, { status: known ? 200 : 404, headers: index.headers })
    response.headers.set('Cache-Control', known ? 'no-cache' : 'no-store')
    response.headers.set('X-Tuzhan-Version', env.CF_VERSION_METADATA?.id || 'local')
    response.headers.append('Vary', 'Accept, Sec-Fetch-Dest')
    return response
  },
}
