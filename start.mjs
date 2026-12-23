import { spawn } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const lan = process.argv.includes('--lan')
const hosts = Object.values(networkInterfaces())
  .flat()
  .filter((r) => r.family === 'IPv4' && !r.internal)
  .map((r) => r.address)
const local = spawn(process.execPath, ['server/local.js'], {
  env: { ...process.env, HOST: lan ? '0.0.0.0' : '127.0.0.1' },
  stdio: ['inherit', 'pipe', 'inherit']
})
local.stdout.on('data', (chunk) => {
  const port = String(chunk).match(/Solar Rush port (\d+)/)?.[1]
  if (!port) return
  const urls = (lan && hosts.length ? hosts : ['127.0.0.1']).map((h) => 'http://' + h + ':' + port + '/')
  if (lan)
    console.log(
      'Nur für ein vertrauenswürdiges Heimnetz. HTTP ist unverschlüsselt. Öffne auf allen Geräten dieselbe Adresse.'
    )
  console.log('Solar Rush läuft. Zum Beenden Strg+C drücken.\n' + urls.join('\n'))
  if (process.argv.includes('--no-open')) return
  const [cmd, ...args] =
    process.platform === 'win32'
      ? ['cmd.exe', '/c', 'start', '']
      : process.platform === 'darwin'
        ? ['open']
        : ['xdg-open']
  const browser = spawn(cmd, [...args, urls[0]], { stdio: 'ignore' })
  browser.on('error', () => console.log('Öffne die Adresse in deinem Browser.'))
  browser.unref()
})
local.on('exit', (code) => (process.exitCode = code ?? 0))
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => local.kill())
