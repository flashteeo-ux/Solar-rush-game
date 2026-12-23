// Exercise two real browser clients on CPU-only CI. Substitute only rendering.
import { build } from 'vite'
import { mkdir, mkdtemp } from 'node:fs/promises'
await mkdir('stage', { recursive: true })
const outDir = await mkdtemp('stage/network-')
await build({
  build: { outDir },
  plugins: [
    {
      name: 'logic-only',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/src/scene.js'))
          return 'export async function createWorld(){return {render(){},setTrack(){},paint(){},resize(){}}}'
      }
    }
  ]
})
process.env.BUILD = outDir
process.env.TEST_PORT ??= '4198'
if (process.env.CLASSIC) await import('./network.mjs')
else {
  if (!process.env.FLEET && !process.env.LAG_TEST) process.env.SLOW_FRAMES = '1'
  await import('./network-rockets.mjs')
}
