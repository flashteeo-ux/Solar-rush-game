// One rendered production client and seven independent HTTP pilots, loopback by default.
// Explicit live mode runs only one private unranked match on the game site.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
const live = process.env.SOLAR_PRIVATE_MATCH === '1'
const timings = []
await mkdir('test-results', { recursive: true })
const cwd = await mkdtemp('test-results/room-')
await mkdir(cwd + '/dist')
if (!live) await copyFile((process.env.BUILD || 'dist') + '/index.html', cwd + '/dist/index.html')
const server = live
  ? null
  : spawn(process.execPath, [resolve('server/local.js')], {
      cwd,
      env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit']
    })
let browser
try {
  const port = live
    ? null
    : String((await once(server.stdout, 'data'))[0])
        .trim()
        .split(' ')
        .at(-1)
  const origin = live
    ? 'https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site'
    : 'http://127.0.0.1:' + port
  browser = await chromium.launch({
    proxy: live && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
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
    localStorage.setItem(
      'solar-rush-profile-1',
      JSON.stringify({ index: 4, quality: 0, mute: true, telemetry: true })
    )
    window.apexStats = {
      early: [],
      rtt: [],
      sent: [],
      received: [],
      server: [],
      outside: [],
      batched: 0,
      ticks: []
    }
    const stats = window.apexStats,
      request = window.fetch
    const sentFrames = new Map(),
      send = WebSocket.prototype.send
    stats.sockets = 0
    WebSocket.prototype.send = function (raw) {
      // A spectator has an independent sequence space and no drive inputs.
      if (JSON.parse(raw).body.op === 'watch') return send.call(this, raw)
      if (!this.tracked) {
        this.tracked = true
        this.addEventListener('message', (e) => {
          const { seq, status, serverMs, result, preview } = JSON.parse(e.data)
          if (preview && sentFrames.has(seq)) stats.early.push(performance.now() - sentFrames.get(seq))
          if (status === 200 && sentFrames.has(seq)) {
            const now = performance.now()
            stats.sockets++
            if (Number.isFinite(serverMs)) {
              stats.server.push(serverMs)
              stats.outside.push(now - sentFrames.get(seq) - serverMs)
              if (result.batched) stats.batched++
              const tick = result.players.find((p) => p.id === result.id)?.tick
              if (tick > (stats.ticks.at(-1) || 0)) stats.ticks.push(tick)
            }
            stats.received.push(now)
            stats.rtt.push(now - sentFrames.get(seq))
            sentFrames.delete(seq)
          }
        })
      }
      const t = performance.now()
      sentFrames.set(JSON.parse(raw).seq, t)
      stats.sent.push(t)
      return send.call(this, raw)
    }
    window.fetch = async (...args) => {
      const drive =
        args[0] === '/api/race' &&
        JSON.parse(args[1].body).op === 'drive' &&
        document.body.dataset.mode === 'race'
      const sent = performance.now()
      if (drive) stats.sent.push(sent)
      const response = await request(...args)
      if (drive && response.ok) {
        stats.received.push(performance.now())
        stats.rtt.push(performance.now() - sent)
      }
      return response
    }
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyQ' || stats.pressed) return
      stats.pressed = performance.now()
      const observer = new MutationObserver(() => {
        if (document.querySelector('#chargeLabel').textContent === 'Aktiv') {
          stats.shield = performance.now() - stats.pressed
          observer.disconnect()
        }
      })
      observer.observe(document.querySelector('#chargeLabel'), {
        childList: true,
        characterData: true,
        subtree: true
      })
    })
    window.framesInRace = []
    function count(t) {
      if (document.body?.dataset.mode === 'race') window.framesInRace.push(t)
      requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
  })
  await page.goto(origin)
  console.log(await page.title())
  if (live) assert.match(await page.title(), /Solar Rush 10[.]4/)
  assert.match(await page.title(), /^Solar Rush /)
  const click = (sel) =>
    page
      .locator(sel)
      .first()
      .evaluate((b) => b.click())
  await page.waitForSelector('#lobby:visible')
  console.log('Menu ready')
  await click('[data-do=rocket]')
  await click('[data-do=rocketOnline]')
  await click(process.env.SQUAD === '1' ? '[data-net=rocketSquad]' : '[data-net=rocketPrivate]')
  console.log('Opening rocket room')
  await page.waitForSelector('#pilots')
  const code = (await page.locator('#modalTitle').textContent()).split(' ')[1]
  const guests = process.env.MIXED ? 1 : 7
  const pilots = Array.from({ length: guests }, () => randomBytes(32).toString('hex'))
  async function post(key, op, b = {}) {
    const sent = performance.now()
    const r = await fetch(origin + '/api/race', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      signal: AbortSignal.timeout(5200),
      body: JSON.stringify({ key, code, op, kit: 1, compact: 1, ...b })
    })
    assert.equal(r.status, 200)
    const result = await r.json()
    if (op === 'drive') timings.push(performance.now() - sent)
    return result
  }
  await Promise.all(pilots.map((key) => post(key, 'join')))
  await page.waitForSelector('#pilots .net-row:nth-child(' + (guests + 1) + ')')
  assert.equal(
    await page.locator('#botCount').textContent(),
    guests === 7 ? '' : '+' + (7 - guests) + ' KI'
  )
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
      const inputs = Array.from({ length: end - from }, (_, j) => {
        const tick = from + j
        const power = tick === 0 ? 4 + i : tick === 2400 && i < 3 ? 11 + i : 0
        return 100 | 1024 | (power << 12) | ((tick + 60 * i) % 500 < 120 ? 256 : 0)
      })
      const d = await post(key, 'drive', { inputs, from })
      const me = d.players.find((p) => p.id === d.id)
      for (const tick of i < 3 ? [0, 2400] : [0]) {
        if (from <= tick && me.tick > tick) assert.equal(me.p.cooldown, 2161 - (me.tick - tick))
      }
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
    await page.keyboard.press('1')
    await page.waitForSelector('[data-hold=mod1].active', { timeout: 6000 })
    await wait(7300)
    const meter = await page.locator('#telemetry').textContent()
    console.log('Live meter', meter)
    if (process.env.SQUAD === '1')
      assert.match(
        await page.locator('#lapInfo').textContent(),
        /^(Gold|Cyan) [0-9]+ : [0-9]+ (Gold|Cyan)$/
      )
    const meterBox = await page.locator('#telemetry').boundingBox(),
      arsenal = await page.locator('#arsenal').boundingBox()
    assert(meterBox.y + meterBox.height < arsenal.y)
    assert.match(meter, /FPS.*GL.*×.*ms/)
    if (process.env.CAPTURE) await page.screenshot({ path: cwd + '/flight.png' })
    await page.waitForSelector('#finishes .net-row:nth-child(8)')
    const report = page.locator('.raceReport')
    await report.locator('summary').click()
    assert.match(await report.innerText(), /Antwortzeit · Median/)
    console.log('In-game report:', await report.locator('summary').textContent())
    const frames = await page.evaluate(() => window.framesInRace)
    const intervals = frames
      .slice(1)
      .map((t, i) => t - frames[i])
      .sort((a, b) => a - b)
    const fps = (1000 * (frames.length - 1)) / (frames.at(-1) - frames[0])
    console.log({
      frames: frames.length,

      fps: fps.toFixed(1),
      pctOver25: ((100 * intervals.filter((x) => x > 25).length) / intervals.length).toFixed(2),
      p99ms: intervals[Math.floor(0.99 * intervals.length)],
      p95ms: intervals[Math.floor(0.95 * intervals.length)],
      dimensions: await page.locator('#game').evaluate((c) => [c.width, c.height]),
      view: await page.locator('#game').getAttribute('data-renderer'),
      score: await page.locator('#combatScore').textContent()
    })
    const stats = await page.evaluate(() => window.apexStats)
    const median = (values) => Math.round(values.sort((a, b) => a - b)[Math.floor(values.length / 2)])
    const gap = (a) => median(a.slice(1).map((x, i) => x - a[i]))
    console.log('Browser ms', {
      shieldHud: stats.shield,
      requests: stats.rtt.length,
      sockets: stats.sockets,
      sendGap: gap(stats.sent),
      responseGap: gap(stats.received),
      rtt: median(stats.rtt),
      previewMs: median(stats.early),
      previews: stats.early.length,
      server: median(stats.server),
      outside: median(stats.outside),
      batched: stats.batched,
      confirmedStepMs:
        stats.ticks.length > 1
          ? median(stats.ticks.slice(1).map((v, i) => ((v - stats.ticks[i]) * 1000) / 120))
          : null
    })
    assert(Number.isFinite(stats.shield))
    assert(frames.length > 1)
    if (process.env.CAPTURE) {
      await page.setViewportSize({ width: 320, height: 690 })
      await report.scrollIntoViewIfNeeded()
      assert.ok(await report.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      await report.screenshot({ path: cwd + '/report.png' })
    }
  }
  async function watch() {
    // Sample a separate spectator stream in our own private room. Keep the
    // renderer benchmark to one canvas and exclude this from driver RTT.
    await wait(Math.max(0, start - Date.now() + 3000))
    const seen = await page.evaluate(
      ({ code, key }) =>
        new Promise((resolve, reject) => {
          const ws = new WebSocket('/api/live')
          const timer = setTimeout(() => {
            ws.close()
            reject(Error('No spectator data'))
          }, 12000)
          const ticks = []
          const poll = () =>
            ws.send(JSON.stringify({ seq: ticks.length + 1, body: { op: 'watch', key, code } }))
          ws.onopen = poll
          ws.onmessage = (e) => {
            const { seq, status, result } = JSON.parse(e.data)
            if (
              status !== 200 ||
              seq !== ticks.length + 1 ||
              !result.spectator ||
              result.players.length !== 8 ||
              result.snapshot ||
              result.players.some((p) => p.arsenal?.ammo !== undefined)
            ) {
              clearTimeout(timer)
              ws.close()
              return reject(Error('Invalid spectator response'))
            }
            ticks.push(Math.max(...result.players.map((p) => p.tick)))
            if (ticks.length < 10) return setTimeout(poll, 150)
            clearTimeout(timer)
            ws.close()
            resolve(ticks)
          }
        }),
      { code, key: randomBytes(32).toString('hex') }
    )
    assert.ok(seen.at(-1) > seen[0])
    console.log('Spectator WS: 10 updates with 8 racers, ticks', seen[0], seen.at(-1))
  }
  const [shots] = await Promise.all([Promise.all(pilots.map(race)), human(), watch()])
  console.log(
    'Remote launches',
    shots.reduce((a, b) => a + b)
  )
  timings.sort((a, b) => a - b)
  console.log(
    'Drive packets',
    timings.length,
    'median/p95/max ms',
    [0.5, 0.95, 1].map((f) => Math.round(timings[Math.ceil(f * timings.length) - 1]))
  )
  // The compact protocol omits rivals' cumulative counters.
  const final = await post(pilots[0], 'sync', { compact: 0 })
  assert.equal(final.players.filter((p) => p.finish).length, 8)
  if (process.env.SQUAD === '1') {
    assert.equal(final.squad, true)
    assert.equal(final.players.filter((r) => r.team === 1).length, 4)
    assert.equal(final.players.filter((r) => r.team === 0).length, 4)
    assert.ok(final.totals[0] + final.totals[1] >= 36)
    console.log('Final Gold / Cyan', final.totals)
  }
  const bots = final.players.filter((p) => p.bot)
  assert.equal(bots.length, 7 - guests)
  console.log(
    'AI at finish',
    bots.length,
    'shots',
    bots.reduce((s, b) => s + b.arsenal.fired, 0),
    'blocks',
    bots.reduce((s, b) => s + b.arsenal.blocks, 0)
  )
  if (bots.length) assert(bots.some((p) => p.arsenal.fired))
  assert(shots.some((n) => n > 0))
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server?.kill()
}
