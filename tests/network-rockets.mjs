import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
const dir = process.env.SHOTS || 'test-results'
await mkdir(dir, { recursive: true })
const errors = []
const port = process.env.TEST_PORT || '4187'
let server
if (!process.env.URL) {
  const cwd = await mkdtemp(dir + '/server-')
  await mkdir(cwd + '/dist')
  const { copyFile } = await import('node:fs/promises')
  await copyFile((process.env.BUILD || 'dist') + '/index.html', cwd + '/dist/index.html')
  server = spawn(process.execPath, [resolve('server/local.js')], {
    cwd,
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  await once(server.stdout, 'data')
}
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--disable-gpu-compositing']
})
try {
  const make = async (code) => {
    const page = await browser.newPage({
      deviceScaleFactor: 0.35,
      viewport: { width: 640, height: 420 }
    })
    page.setDefaultTimeout(120000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    page.on('response', async (r) => {
      if (!r.ok()) console.log(r.status(), r.url(), await r.text().catch(() => ''))
    })
    await page.addInitScript(() =>
      localStorage.setItem('solar-rush-profile-1', JSON.stringify({ index: 0, quality: 2, mute: true }))
    )
    if (process.env.SLOW_FRAMES)
      await page.addInitScript(() => {
        const render = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (cb) => {
          if (['menu', 'countdown', 'race'].includes(document.body?.dataset.mode))
            return setTimeout(() => cb(performance.now()), 3200)
          return render(cb)
        }
      })
    await page.goto(
      (process.env.URL || 'http://127.0.0.1:' + port + '/') + (code ? '?room=' + code : '')
    )
    await page.waitForSelector('#lobby:visible')

    return page
  }
  const click = (p, id) => p.locator('[data-net=' + id + ']').evaluate((b) => b.click())
  const a = await make()
  const press = (p, id) =>
    p
      .locator('[data-do=' + id + ']')
      .first()
      .evaluate((b) => b.click())
  await press(a, 'rocket')
  await press(a, 'rocketOnline')
  await click(a, 'rocketPrivate')
  await a.waitForSelector('#pilots')
  const code = (await a.locator('#modalTitle').textContent()).split(' ')[1]
  console.log('Private lobby')
  const b = await make(code)
  await b.waitForSelector('#roomKey')
  assert.equal(await b.inputValue('#roomKey'), code)
  await click(b, 'join')
  await a.waitForSelector('[data-net=go]:enabled')
  await click(a, 'go')
  await Promise.all(
    [a, b].map((p) => p.waitForSelector('body.armed[data-mode=race]', { state: 'attached' }))
  )
  console.log('Race started')
  await Promise.all([a.keyboard.down('e'), b.keyboard.down('q'), b.keyboard.down('Space')])
  await b.waitForTimeout(1600)
  await b.keyboard.up('Space')
  await a.waitForFunction(() => parseInt(document.querySelector('#ammoLabel').textContent) < 3, null, {
    polling: 100
  })
  await b.waitForFunction(() => document.querySelector('#chargeLabel').textContent !== 'Schild', null, {
    polling: 100
  })
  console.log('Fired and shielded')
  await a.screenshot({ path: dir + '/rockets.png' })
  await Promise.all([a, b].map((p) => p.waitForSelector('#finishes .net-row:nth-child(2)')))
  const results = (p) =>
    p
      .locator('#finishes')
      .textContent()
      .then((s) => s.replace(' · Du', ''))
  assert.equal(await results(a), await results(b))
  for (const p of [a, b]) console.log(await p.locator('#combatScore').textContent())
  assert.match(
    (await a.locator('#combatScore').textContent()) +
      ' ' +
      (await b.locator('#combatScore').textContent()),
    /[1-9]\d* (Treffer|abgewehrt|ausgewichen)/
  )
  assert.equal(await a.locator('[data-net=rank]').count(), 0)
  await press(a, 'home')
  await press(a, 'online')
  await a.waitForSelector('#roomKey')
  if (!process.env.URL) assert.equal(await a.locator('#net .net-row').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Confirmed equal finish order and isolated leaderboard')
} finally {
  await browser.close()
  server?.kill()
}
