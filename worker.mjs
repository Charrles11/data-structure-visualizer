// Cloudflare serves existing files before calling this handler.
export function isAssetPath(pathname) {
  try {
    const path = decodeURIComponent(pathname)
    return /^\/+assets(?:\/|$)/i.test(path) || path.includes('.')
  } catch {
    return true
  }
}

function notFound(request) {
  return new Response(request.method === 'HEAD' ? null : 'Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    }
    const { pathname, origin } = new URL(request.url)
    const accept = request.headers.get('Accept') || '*/*'
    const dest = request.headers.get('Sec-Fetch-Dest')
    if (
      isAssetPath(pathname) ||
      (dest && !['document', 'iframe', 'empty'].includes(dest)) ||
      !/text\/html|\*\/\*/i.test(accept)
    ) {
      return notFound(request)
    }

    // Keep query, history and the Vue not-found page at the requested URL.
    const known = /^\/(?:about|editor|practice|lab\/bfs|algorithms\/[^/]+\/[^/]+)\/?$/i.test(
      pathname,
    )
    if (!known && !/text\/html/i.test(accept)) return notFound(request)
    const index = await env.ASSETS.fetch(new URL('/', origin), { method: request.method })
    if (!index.ok) return index
    const response = new Response(index.body, { status: known ? 200 : 404, headers: index.headers })
    response.headers.set('Cache-Control', known ? 'no-cache' : 'no-store')
    response.headers.append('Vary', 'Accept, Sec-Fetch-Dest')
    return response
  },
}
