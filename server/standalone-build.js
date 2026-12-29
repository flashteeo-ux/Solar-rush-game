// Generate a portable Cloudflare Workers project. No network or account
// changes here. Supply the D1 UUID and the owned frontend origin at build time.
import { build } from 'vite'
import { execFileSync } from 'node:child_process'
import { cpSync, writeFileSync } from 'node:fs'
const out = 'stage/standalone'
const database_id = process.env.D1_DATABASE_ID
if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(database_id || ''))
  throw Error('D1_DATABASE_ID missing or invalid')
const origin = process.env.GAME_ORIGIN
if (origin && (new URL(origin).origin !== origin || !origin.startsWith('https://')))
  throw Error('GAME_ORIGIN must be an HTTPS origin without a trailing slash')
process.env.VITE_RACE_SERVER = ''
await build({ build: { outDir: out + '/client', emptyOutDir: true } })
execFileSync(process.execPath, ['server/build-worker.js', out, out + '/client'])
cpSync('drizzle', out + '/drizzle', { recursive: true })
writeFileSync(
  out + '/wrangler.json',
  JSON.stringify(
    {
      name: 'solar-rush-game',
      main: 'worker/index.js',
      compatibility_date: '2025-06-01',
      workers_dev: true,
      vars: origin ? { GAME_ORIGIN: origin } : {},
      d1_databases: [
        { binding: 'DB', database_name: 'solar-rush', database_id, migrations_dir: 'drizzle' }
      ]
    },
    null,
    2
  )
)
