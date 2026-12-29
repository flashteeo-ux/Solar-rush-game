import { build } from 'vite'
import { legacyHome } from '../src/hosting.js'
const server = new URL(process.env.VITE_RACE_SERVER || legacyHome)
if (server.protocol !== 'https:' || server.origin + '/' !== server.href)
  throw Error('Expected HTTPS server origin')
process.env.VITE_RACE_SERVER = server.origin
await build({ build: { outDir: 'stage/vercel', emptyOutDir: true } })
