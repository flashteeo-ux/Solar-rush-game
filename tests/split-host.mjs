// Two local TLS origins, one browser per pilot. No live deployment involved.
import { createServer } from 'node:https'
import { WebSocketServer } from 'ws'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDB } from '../server/sqlite.js'
import { bindRaceSocket } from '../server/socket.js'
import worker from '../server/worker.js'
const dir = mkdtempSync(join(tmpdir(), 'rush-'))
const key = join(dir, 'key.pem'),
  cert = join(dir, 'cert.pem')
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-keyout',
    key,
    '-out',
    cert
  ],
  { stdio: 'ignore' }
)
const tls = { key: readFileSync(key), cert: readFileSync(cert) }
rmSync(dir, { recursive: true })
const db = openDB()
const listen = async (s) => {
  await new Promise((resolve) => s.listen(0, '127.0.0.1', resolve))
  return 'https://127.0.0.1:' + s.address().port
}
const frontend = createServer(tls, (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(readFileSync(join(process.env.BUILD, 'index.html')))
})
const origin = await listen(frontend)
const api = createServer(tls, async (req, res) => {
  const request = new Request(address + req.url, {
    headers: req.headers,
    method: req.method,
    body: req.method === 'POST' ? req : undefined,
    duplex: 'half'
  })
  const response = await worker.fetch(request, { GAME_ORIGIN: origin, DB: db })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
})
const hub = new WebSocketServer({ noServer: true })
api.on('upgrade', (r, s, h) => {
  if (r.headers.origin !== origin || r.url !== '/api/live') return s.destroy()
  hub.handleUpgrade(r, s, h, (ws) => bindRaceSocket(ws, db))
})
const address = await listen(api)
try {
  process.env.SPLIT_FRONTEND = origin + '/'
  process.env.VITE_RACE_SERVER = address
  process.env.FLEET = '1'
  await import('./network-logic.mjs')
} finally {
  frontend.close()
  api.close()
  hub.close()
  db.close()
}
