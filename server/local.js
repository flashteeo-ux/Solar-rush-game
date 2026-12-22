import { createServer } from 'node:http'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { openDB } from './sqlite.js'
import { handle } from './api.js'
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
      const result = await handle(
        new Request(url, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) }),
        db
      )
      res.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text())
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
server.listen(port, '0.0.0.0', () => console.log('Solar Rush port ' + port))
