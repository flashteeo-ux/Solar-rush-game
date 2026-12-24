import { bindRaceSocket } from './socket.js'
import { clubHandler } from './club.js'
import { Worker } from 'node:worker_threads'
import { warmup } from './warmup.js'
import { createServer } from 'node:http'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { openDB } from './sqlite.js'
import { raceApi } from './api.js'
mkdirSync('data', { recursive: true })
const file = 'data/league.sqlite'
const db = openDB(file)
const maintenance = new Worker(new URL('./checkpoint.js', import.meta.url), { workerData: file })
maintenance.on('error', (e) => console.warn('SQLite automatic checkpoint fallback:', e.message))
maintenance.unref()
const port = Number(process.env.PORT || 3000)
const server = createServer(async (req, res) => {
  try {
    const path = req.url.split('?')[0]
    if (path === '/api/club' && req.method === 'POST') {
      const request = new Request('http://' + req.headers.host + path, {
        method: 'POST',
        headers: req.headers,
        body: req,
        duplex: 'half'
      })
      const r = await clubHandler(request, db, req.socket.remoteAddress)
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(await r.text())
      return
    }
    if (path === '/api/race' && req.method === 'POST') {
      const url = new URL('http://' + req.headers.host + '/api/race')
      if (req.headers.origin && new URL(req.headers.origin).host === url.host)
        url.protocol = new URL(req.headers.origin).protocol
      const reply = (status, value) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(value))
      }
      if (!req.headers['content-type']?.startsWith('application/json'))
        return reply(400, { error: 'Ungültige Anfrage.' })
      if (req.headers.origin && req.headers.origin !== url.origin)
        return reply(403, { error: 'Ungültige Herkunft.' })
      // Most pilot updates arrive in one chunk. Bound the body even for
      // chunked requests and avoid building an async iterator per packet.
      let first,
        chunks,
        size = 0
      req.on('error', () => res.destroy())
      req.on('data', (chunk) => {
        if (size > 8192) return
        size += chunk.length
        if (size > 8192) return res.writeHead(413).end()
        if (!first) first = chunk
        else (chunks ??= [first]).push(chunk)
      })
      req.on('end', async () => {
        if (size > 8192) return
        let body
        try {
          body = JSON.parse(chunks ? Buffer.concat(chunks, size) : first)
        } catch {
          return reply(400, { error: 'Ungültige Anfrage.' })
        }
        try {
          reply(200, await raceApi(db, body))
        } catch (e) {
          reply(e.status || 503, {
            error: e.status ? e.message : 'Rennserver vorübergehend nicht erreichbar.'
          })
        }
      })
      return
    }
    if (path === '/favicon.ico') {
      res.writeHead(204).end()
      return
    }
    const file = path === '/' ? 'index.html' : path.slice(1)
    if (
      !/^(index\.html|download\.html|Solar-Rush-[a-zA-Z0-9-]+\.zip|solar-rush\.png)$/.test(file) ||
      !existsSync('dist/' + file)
    ) {
      res.writeHead(404).end()
      return
    }
    const mime = { html: 'text/html; charset=utf-8', zip: 'application/zip', png: 'image/png' }
    res.writeHead(200, { 'Content-Type': mime[file.split('.').at(-1)], 'Cache-Control': 'no-cache' })
    res.end(readFileSync('dist/' + file))
  } catch {
    res.writeHead(400).end()
  }
})
// Keep lobby connections alive across the five-second starting countdown.
server.keepAliveTimeout = 15000
// The portable HTML distribution also runs without an npm install.
const sockets = await import('ws').catch((e) => {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e
})
if (sockets) {
  const hub = new sockets.WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false })
  server.on('upgrade', (request, socket, head) => {
    if (request.url !== '/api/live' || request.headers.origin !== 'http://' + request.headers.host) {
      socket.destroy()
      return
    }
    hub.handleUpgrade(request, socket, head, (ws) => {
      ws.on('error', () => ws.terminate())
      bindRaceSocket(ws, db)
    })
  })
}
await warmup()
server.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('Solar Rush port ' + server.address().port)
)
