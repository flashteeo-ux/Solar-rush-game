// One rendered production client and seven independent HTTP pilots, loopback only.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
await mkdir('test-results', { recursive: true })
const cwd = await mkdtemp('test-results/room-')
await mkdir(cwd + '/dist')
await copyFile((process.env.BUILD || 'dist') + '/index.html', cwd + '/dist/index.html')
const server = spawn(process.execPath, [resolve('server/local.js')], {
  cwd,
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit']
})
let browser
try {
  const port = String((await once(server.stdout, 'data'))[0])
    .trim()
    .split(' ')
    .at(-1)
  const origin = 'http://127.0.0.1:' + port
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.on('response', (r) => {
    if (!r.ok()) errors.push(r.status())
  })
  await page.addInitScript(() => {
    localStorage.setItem('solar-rush-profile-1', JSON.stringify({ index: 4, quality: 0, mute: true }))
    window.framesInRace = []
    function count(t) {
      if (document.body?.dataset.mode === 'race') window.framesInRace.push(t)
      requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
  })
  await page.goto(origin)
  const click = (sel) =>
    page
      .locator(sel)
      .first()
      .evaluate((b) => b.click())
  await page.waitForSelector('#lobby:visible')
  console.log('Menu ready')
  await click('[data-do=rocket]')
  await click('[data-do=rocketOnline]')
  await click('[data-net=rocketPrivate]')
  console.log('Opening rocket room')
  await page.waitForSelector('#pilots')
  const code = (await page.locator('#modalTitle').textContent()).split(' ')[1]
  const pilots = Array.from({ length: 7 }, () => randomBytes(32).toString('hex'))
  async function post(key, op, b = {}) {
    const r = await fetch(origin + '/api/race', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key, code, op, kit: 1, compact: 1, ...b })
    })
    assert.equal(r.status, 200)
    return r.json()
  }
  await Promise.all(pilots.map((key) => post(key, 'join')))
  await page.waitForSelector('#pilots .net-row:nth-child(8)')
  await click('[data-net=go]')
  let start
  while (!start) {
    await wait(140)
    start = (await post(pilots[0], 'sync')).start
  }
  console.log('Eight in room', cwd)
  async function race(key, i) {
    await wait(start - Date.now() + 70 + i * 12)
    let from = 0
    while (Date.now() - start < 90000) {
      const end = Math.min(from + 600, Math.floor((Date.now() - start) * 0.12))
      if (end <= from) {
        await wait(15)
        continue
      }
      const inputs = Array.from(
        { length: end - from },
        (_, j) => 100 | 1024 | ((from + j + 60 * i) % 500 < 120 ? 256 : 0)
      )
      const d = await post(key, 'drive', { inputs, from })
      const me = d.players.find((p) => p.id === d.id)
      if (me.finish) return me.arsenal.fired
      from = me.tick
      await wait(130)
    }
    throw Error('No finish')
  }
  async function human() {
    await page.waitForSelector('body[data-mode=race]', { state: 'attached' })
    await page.keyboard.down('e')
    await page.keyboard.down('q')
    await wait(7300)
    await page.screenshot({ path: cwd + '/flight.png' })
    await page.waitForSelector('#finishes .net-row:nth-child(8)')
    const frames = await page.evaluate(() => window.framesInRace)
    const intervals = frames
      .slice(1)
      .map((t, i) => t - frames[i])
      .sort((a, b) => a - b)
    const fps = (1000 * (frames.length - 1)) / (frames.at(-1) - frames[0])
    console.log({
      frames: frames.length,
      fps: fps.toFixed(1),
      p95ms: intervals[Math.floor(0.95 * intervals.length)],
      view: (await page.locator('#fastRace').isVisible()) ? 'FastView' : 'WebGL',
      score: await page.locator('#combatScore').textContent()
    })
    assert(frames.length > 1)
  }
  const [shots] = await Promise.all([Promise.all(pilots.map(race)), human()])
  console.log(
    'Remote launches',
    shots.reduce((a, b) => a + b)
  )
  assert(shots.some((n) => n > 0))
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.kill()
}
