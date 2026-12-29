import { bindRaceSocket } from './socket.js'
import { clubHandler } from './club.js'
import { handle } from './api.js'
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    const origin = request.headers.get('Origin')
    const external = origin && origin === env.GAME_ORIGIN && origin.startsWith('https://')
    if (pathname === '/api/live') {
      if (
        request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        (!external && origin !== new URL(request.url).origin)
      )
        return new Response(null, { status: 403 })
      const pair = new WebSocketPair()
      pair[1].accept()
      bindRaceSocket(pair[1], env.DB)
      return new Response(null, { status: 101, webSocket: pair[0] })
    }
    if (pathname === '/api/club' || pathname === '/api/race') {
      const headers = {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin'
      }
      if (request.method === 'OPTIONS')
        return external
          ? new Response(null, { status: 204, headers })
          : new Response(null, { status: 403 })
      // Both route handlers also validate same-origin requests on local Node.
      // Normalize only the explicitly allowed deployment after exact matching.
      if (external) {
        request = new Request(request)
        request.headers.set('origin', new URL(request.url).origin)
      }
      const response = await (pathname === '/api/club'
        ? clubHandler(request, env.DB, request.headers.get('cf-connecting-ip') || 'public')
        : handle(request, env.DB))
      if (external) for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      return response
    }
    if (pathname === '/favicon.ico') return new Response(null, { status: 204 })
    if (pathname === '/' || pathname === '/index.html')
      return new Response(__GAME_HTML__, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache',
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'no-referrer'
        }
      })
    return new Response('Not found', { status: 404 })
  }
}
