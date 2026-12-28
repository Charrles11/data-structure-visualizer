// Cloudflare serves existing files before calling this handler.
export function isAssetPath(pathname) {
  try {
    const path = decodeURIComponent(pathname)
    return /^\/+assets(?:\/|$)/i.test(path) || path.includes('.')
  } catch {
    return true
  }
}

function notFound(request, env) {
  return new Response(request.method === 'HEAD' ? null : 'Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'X-Tuzhan-Version': env.CF_VERSION_METADATA?.id || 'local',
    },
  })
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
      const asset = await env.ASSETS.fetch(new URL(pathname, origin), {
        method: request.method,
        redirect: 'manual',
      })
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
      if (asset.status >= 500) return asset
      return notFound(request, env)
    }
    const accept = request.headers.get('Accept') || '*/*'
    const dest = request.headers.get('Sec-Fetch-Dest')
    if (
      isAssetPath(pathname) ||
      (dest && !['document', 'iframe', 'empty'].includes(dest)) ||
      !/text\/html|\*\/\*/i.test(accept)
    ) {
      return notFound(request, env)
    }

    // Keep query, history and the Vue not-found page at the requested URL.
    const known = /^\/(?:about|editor|practice|lab\/bfs|algorithms\/[^/]+\/[^/]+)\/?$/i.test(
      pathname,
    )
    if (!known && !/text\/html/i.test(accept)) return notFound(request, env)
    const index = await env.ASSETS.fetch(new URL('/', origin), { method: request.method })
    if (!index.ok) return index
    const response = new Response(index.body, { status: known ? 200 : 404, headers: index.headers })
    response.headers.set('Cache-Control', known ? 'no-cache' : 'no-store')
    response.headers.set('X-Tuzhan-Version', env.CF_VERSION_METADATA?.id || 'local')
    response.headers.append('Vary', 'Accept, Sec-Fetch-Dest')
    return response
  },
}
