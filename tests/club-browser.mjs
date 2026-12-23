import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mkdtemp, mkdir, copyFile } from 'node:fs/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
await mkdir('test-results', { recursive: true })
const cwd = await mkdtemp('test-results/club-')
await mkdir(cwd + '/dist')
await copyFile('dist/index.html', cwd + '/dist/index.html')
const server = spawn(process.execPath, [resolve('server/local.js')], {
  cwd,
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit']
})
const port = String((await once(server.stdout, 'data'))[0])
  .trim()
  .split(' ')
  .at(-1)
const url = 'http://127.0.0.1:' + port + '/'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const errors = []
let p
async function make() {
  p = await browser.newPage({ viewport: { width: 900, height: 600 } })
  p.setDefaultTimeout(26000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (!r.ok()) errors.push(r.status())
  })
  p.on('request', (req) => {
    if (!req.url().startsWith(url) && !req.url().startsWith('data:') && !req.url().startsWith('blob:'))
      errors.push(new URL(req.url()).origin)
  })
  await p.goto(url)
  await p.locator('.clubBtn').click()
  await click('account')
}
const click = (k) => p.locator('[data-club="' + k + '"]').click()
try {
  await make()
  await click('signup')
  const code = await p.locator('#privateCode').textContent()
  assert.equal(code.length, 53)
  await click('continue')
  const name = 'QA' + Date.now()
  await p.fill('#name', name)
  await click('name')
  await click('upload')
  await p.getByText('Gesichert.', { exact: true }).waitFor()
  await click('logout')
  await p.waitForSelector('.leg')
  await p.close()
  await make()
  await p.fill('#loginCode', code)
  await click('codeLogin')
  await p.waitForSelector('[data-club=download]')
  assert.equal(await p.locator('#club .clubHero strong').textContent(), name)
  console.log('New registration and login from another browser verified')
  await p.locator('.clubFiles summary').click()
  const dl = p.waitForEvent('download')
  await p.click('#saveFile')
  const data = JSON.parse(await readFile(await (await dl).path(), 'utf8'))
  assert.equal(data.game, 'Solar Rush')
  assert(!JSON.stringify(data).includes(code.replaceAll('-', '')))
  console.log('export verified')
  p.once('dialog', (d) => d.accept(name))
  await click('closeAccount')
  await p.waitForSelector('.leg')
  console.log('test account removed')
  data.profile.xp = 12345
  p.once('dialog', (d) => d.accept())
  await p
    .locator('.clubFiles input')
    .setInputFiles({
      name: 'save.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data))
    })
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('solar-rush-profile-1'))?.xp === 12345)
  console.log('import verified')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors, await p.locator('#clubMsg').allTextContents())
  throw e
} finally {
  server.kill()
  await browser.close()
}
