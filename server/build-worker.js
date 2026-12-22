import { rolldown } from 'rolldown'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const site = process.argv[2] || 'stage'
const source = process.argv[3] || 'dist'
const bundle = await rolldown({ input: 'server/worker.js' })
const { output } = await bundle.generate({ format: 'es', codeSplitting: false })
const html = readFileSync(source + '/index.html', 'utf8')
if (!html.includes('data-do="online"') || !output[0].code.includes('__GAME_HTML__'))
  throw new Error('Invalid build')
mkdirSync(site + '/worker', { recursive: true })
writeFileSync(
  site + '/worker/index.js',
  output[0].code.replace('__GAME_HTML__', () => JSON.stringify(html))
)
await bundle.close()
