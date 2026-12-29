import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
const dir = process.env.SHOTS || 'test-results'
await mkdir(dir, { recursive: true })
const errors = []
const streams = new Set()
const watchers = new Set()
const eight = process.env.FLEET === '1'
if (eight && process.env.URL) throw Error('Fleet test requires an isolated local server')
const port = process.env.TEST_PORT || '4187'
let server
const split = process.env.SPLIT_FRONTEND
if (split) assert.match(split, /^https:\/\/127[.]0[.]0[.]1:\d+\/$/)
if (!process.env.URL && !split) {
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
  const make = async (code, watching = false) => {
    const page = await browser.newPage({
      ignoreHTTPSErrors: !!split,
      deviceScaleFactor: 0.35,
      viewport: { width: 640, height: 420 }
    })
    page.on('websocket', (ws) =>
      ws.on('framereceived', (e) => {
        const frame = JSON.parse(e.payload)
        if (frame.status === 200) (frame.result?.spectator ? watchers : streams).add(page)
      })
    )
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
    if (process.env.DROP_TEST && !process.env.URL && (!code || watching))
      await page.addInitScript(() => {
        const Original = WebSocket
        const stats = (window.recovery = { connections: 0, sends: 0, http: 0, recovered: false })
        window.WebSocket = class extends Original {
          constructor(...args) {
            super(...args)
            const attempt = ++stats.connections
            this.addEventListener('message', (e) => {
              if (attempt > 1 && JSON.parse(e.data).status === 200) stats.recovered = true
            })
          }
          send(payload) {
            if (++stats.sends === 7) return this.close()
            super.send(payload)
          }
        }
        const request = window.fetch
        window.fetch = (...args) => {
          if (
            args[0] === '/api/race' &&
            stats.sends >= 7 &&
            ['drive', 'watch'].includes(JSON.parse(args[1].body).op)
          )
            stats.http++
          return request(...args)
        }
      })
    if (process.env.LAG_TEST && !process.env.URL)
      await page.addInitScript(() => {
        window.WebSocket = undefined
        const original = window.fetch
        let n = 0,
          last = 0
        const metrics = (window.stats = { count: 0, peak: 0, reordered: 0 })
        window.fetch = async (...args) => {
          if (args[0] !== '/api/race' || JSON.parse(args[1].body).op !== 'drive')
            return original(...args)
          const id = ++n
          metrics.peak = Math.max(metrics.peak, ++metrics.count)
          const response = await original(...args)
          await new Promise((resolve) => setTimeout(resolve, id % 4 === 1 ? 850 : 340))
          if (id < last) metrics.reordered++
          last = Math.max(last, id)
          metrics.count--
          return response
        }
      })
    if (process.env.SLOW_FRAMES)
      await page.addInitScript(() => {
        const render = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (cb) => {
          if (['menu', 'countdown', 'race'].includes(document.body?.dataset.mode))
            return setTimeout(() => cb(performance.now()), 3200)
          return render(cb)
        }
      })
    const requests = []
    const record = (request) => {
      if (request.url().endsWith('/api/race')) requests.push(request.postDataJSON()?.op)
    }
    if (code) page.on('request', record)
    await page.goto(
      (split || process.env.URL || 'http://127.0.0.1:' + port + '/') + (code ? '?room=' + code : '')
    )
    await page.waitForSelector('#lobby:visible')
    if (code) {
      await page.waitForSelector('#roomKey')
      page.off('request', record)
      assert.ok(!requests.includes('board'), 'invite must open independently of the leaderboard')
    }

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
  const teams = process.env.SQUAD === '1'
  await click(a, teams ? 'rocketSquad' : 'rocketPrivate')
  await a.waitForSelector('#pilots')
  const code = (await a.locator('#modalTitle').textContent()).split(' ')[1]
  console.log('Private lobby')
  const guests = await Promise.all(Array.from({ length: eight ? 7 : 1 }, () => make(code)))
  const viewer = eight && !process.env.URL ? await make(code, true) : null
  const [b] = guests
  const clients = [a, ...guests]
  await b.waitForSelector('#roomKey')
  assert.equal(await b.inputValue('#roomKey'), code)
  await Promise.all(
    guests.map(async (p) => {
      await p.waitForSelector('#roomKey')
      assert.equal(await p.inputValue('#roomKey'), code)
      await click(p, 'join')
    })
  )
  await a.waitForSelector('#pilots .net-row:nth-child(' + clients.length + ')')
  await a.waitForSelector('[data-net=go]:enabled')
  await click(a, 'go')
  await Promise.all(
    clients.map((p) => p.waitForSelector('body.armed[data-mode=race]', { state: 'attached' }))
  )
  console.log('Race started', clients.length)
  if (eight) {
    // Observe the short burst before releasing the keys. Waiting for several
    // Playwright round trips can miss the entire 430 ms animation under load.
    await a.evaluate(() => {
      const meter = document.querySelector('#speed')
      const observer = new MutationObserver(() => {
        if (!meter.classList.contains('bursting')) return
        window.driftBurstSeen = true
        observer.disconnect()
      })
      observer.observe(meter, { attributes: true, attributeFilter: ['class'] })
    })
    await a.keyboard.down('Space')
    await a.keyboard.down('ArrowRight')
    await a.waitForFunction(
      () => {
        const meter = document.querySelector('#speed')
        return meter.classList.contains('drifting') && parseInt(meter.dataset.drift.split(' ')[1]) >= 11
      },
      null,
      { timeout: 4000 }
    )
    await a.keyboard.up('Space')
    await a.keyboard.up('ArrowRight')
    await a.waitForSelector('#speed.drifting', { state: 'detached', timeout: 4000 })
    await a.waitForFunction(() => window.driftBurstSeen, null, { timeout: 3000 })
    console.log('Drift charge and release boost OK')
  }
  if (viewer) {
    await click(viewer, 'watch')
    await viewer.waitForSelector('body.watching[data-mode=race]', { state: 'attached', timeout: 12000 })
    assert.equal(await viewer.locator('#radar i').count(), 8)
    const watched = viewer.locator('#follow strong')
    const before = await watched.textContent()
    assert.ok(before)
    await viewer.locator('#follow button').last().click({ timeout: 4000 })
    assert.notEqual(await watched.textContent(), before)
    await viewer.keyboard.press('ArrowLeft')
    assert.equal(await watched.textContent(), before)
    console.log('Ninth client is watching and switching pilots')
  }
  if (eight) {
    await Promise.all(
      guests.slice(1).map(async (p, i) => {
        await p.keyboard.down('e')
        if (i % 2) await p.keyboard.down('q')
      })
    )
  }
  await Promise.all([a.keyboard.down('e'), b.keyboard.down('q'), b.keyboard.down('Shift')])
  await b.waitForTimeout(1600)
  await b.keyboard.up('Shift')
  await a.waitForFunction(() => parseInt(document.querySelector('#ammoLabel').textContent) < 3, null, {
    polling: 100
  })
  await b.waitForFunction(() => document.querySelector('#chargeLabel').textContent !== 'Schild', null, {
    polling: 100
  })
  console.log('Fired and shielded')
  await a.screenshot({ path: dir + '/rockets.png' })
  await Promise.all(clients.map((p) => p.waitForSelector('#finishes .net-row:nth-child(8)')))
  const results = (p) =>
    p
      .locator('#finishes')
      .textContent()
      .then((s) => s.replace(' · Du', ''))
  if (process.env.LAG_TEST && !process.env.URL) {
    for (const client of clients) {
      const stats = await client.evaluate(() => window.stats)
      console.log('Simulated delays', stats)
      // Adaptive window permits 2–4 regular requests and one urgent input.
      assert(stats.peak >= 2 && stats.peak <= 5)
      assert(stats.count >= 0 && stats.count <= 5)
      assert(stats.reordered > 0)
    }
  }
  if (process.env.DROP_TEST && !process.env.URL) {
    for (const client of viewer ? [a, viewer] : [a]) {
      const recovery = await client.evaluate(() => window.recovery)
      console.log('Forced disconnect', client === viewer ? 'spectator' : 'driver', recovery)
      assert.ok(recovery.recovered && recovery.http > 0)
    }
  }
  if (eight) {
    assert.equal(streams.size, 8)
    assert.deepEqual([...watchers], [viewer])
    console.log('8 driver streams + 1 spectator stream OK')
  }
  const order = await results(a)
  assert.equal((order.match(/KI · /g) || []).length, 8 - clients.length)
  for (const p of guests) assert.equal(await results(p), order)
  if (teams) {
    const scores = await Promise.all(clients.map((p) => p.locator('#cupStandings').textContent()))
    assert.equal(new Set(scores).size, 1)
    assert.match(scores[0], /Sieg für|Remis/)
    console.log('Teams agree:', scores[0])
  }
  if (eight) console.log('Eight matching finish tables', order)
  for (const p of [a, b]) console.log(await p.locator('#combatScore').textContent())
  assert.match(
    (await Promise.all(clients.map((p) => p.locator('#combatScore').textContent()))).join(' '),
    /[1-9]\d* (Treffer|abgewehrt|ausgewichen)/
  )
  assert.equal(await a.locator('[data-net=rank]').count(), 0)
  if (!process.env.URL) {
    if (viewer) {
      await viewer.waitForSelector('body[data-mode=finish]', { state: 'attached', timeout: 12000 })
      assert.equal(await viewer.locator('#net .net-row').count(), 8)
      await press(a, 'reel')
      await a.waitForSelector('#reelExit', { timeout: 3000 })
      await a.click('[data-do=pauseReel]')
      await a.locator('#review input').fill('14000')
      await a.waitForFunction(() =>
        document.querySelector('#review output').textContent.startsWith('14,0')
      )
      await a.click('[data-do=rateReel]')
      assert.equal(await a.locator('[data-do=rateReel]').textContent(), '2×')
      await a.keyboard.press('ArrowLeft')
      await a.waitForFunction(() => document.querySelector('#review input').value === '9000')
      await a.click('[data-do=jumpReel][data-id="5"]')
      await a.waitForTimeout(200)
      assert.equal(await a.locator('#review input').inputValue(), '14000')
      await a.click('[data-do=pauseReel]')
      await a.waitForFunction(() => Number(document.querySelector('#review input').value) > 14020)
      await a.click('#reelExit', { timeout: 3000 })
      assert.equal(await results(a), order)
    }
    await b.selectOption('#voteTrack', '7')
    await click(b, 'vote')
    await b.waitForFunction(() => document.querySelector('#tally')?.textContent.includes('× 1'))
    await click(a, 'again')
    await a.waitForSelector('#pilots')
    await b.waitForSelector('#rematch[data-code] button[data-net]')
    await b.locator('#rematch[data-code] button[data-net]').evaluate((b) => b.click())
    await b.waitForSelector('#pilots .net-row:nth-child(2)')
    assert.equal(
      await a.locator('#modalTitle').textContent(),
      await b.locator('#modalTitle').textContent()
    )
    console.log('Voted and joined a private rocket rematch')
    await press(a, 'back')
  } else await press(a, 'home')
  await press(a, 'online')
  await a.waitForSelector('#roomKey')
  if (!process.env.URL) assert.equal(await a.locator('#net .net-row').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Confirmed equal finish order and isolated leaderboard')
} finally {
  await browser.close()
  server?.kill()
}
