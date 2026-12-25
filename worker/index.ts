interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>
  }
}

const ASSET_ORIGIN = 'https://s.starllow.com/pokedex'
const PROXY_PREFIX = '/api/pokedex'

function proxyAsset(request: Request, url: URL): Promise<Response> {
  const path = url.pathname.slice(PROXY_PREFIX.length)
  const target = new URL(`${ASSET_ORIGIN}${path}${url.search}`)

  return fetch(target.toString(), {
    method: request.method,
    headers: {
      accept: request.headers.get('accept') || '*/*',
    },
    redirect: 'follow',
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === PROXY_PREFIX || url.pathname.startsWith(`${PROXY_PREFIX}/`)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method Not Allowed', {
          status: 405,
          headers: { allow: 'GET, HEAD' },
        })
      }

      try {
        return await proxyAsset(request, url)
      }
      catch (error) {
        console.error('Failed to proxy asset request:', error)
        return new Response('Bad Gateway', { status: 502 })
      }
    }

    return env.ASSETS.fetch(request)
  },
}
