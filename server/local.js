import { createServer } from 'node:http'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { openDB } from './sqlite.js'
import { raceApi } from './api.js'
mkdirSync('data', { recursive: true })
const db = openDB('data/league.sqlite')
const port = Number(process.env.PORT || 3000)
const server = createServer(async (req, res) => {
  try {
    const path = req.url.split('?')[0]
    if (path === '/api/race' && req.method === 'POST') {
      const chunks = []
      let size = 0
      for await (const buf of req) {
        if ((size += buf.length) > 8192) {
          res.writeHead(413).end()
          return
        }
        chunks.push(buf)
      }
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
      let body
      try {
        body = JSON.parse(Buffer.concat(chunks))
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
server.listen(port, process.env.HOST || '0.0.0.0', () =>
  console.log('Solar Rush port ' + server.address().port)
)
