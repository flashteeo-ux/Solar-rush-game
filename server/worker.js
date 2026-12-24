import { bindRaceSocket } from './socket.js'
import { clubHandler } from './club.js'
import { handle } from './api.js'
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/live') {
      if (
        request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        request.headers.get('Origin') !== new URL(request.url).origin
      )
        return new Response(null, { status: 403 })
      const pair = new WebSocketPair()
      pair[1].accept()
      bindRaceSocket(pair[1], env.DB)
      return new Response(null, { status: 101, webSocket: pair[0] })
    }
    if (pathname === '/api/club')
      return clubHandler(request, env.DB, request.headers.get('cf-connecting-ip') || 'public')
    if (pathname === '/api/race') return handle(request, env.DB)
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
