import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { sampleReplay } from '../src/replay.js'

const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const output = process.env.SHOTS || 'test-results'
await mkdir(output, { recursive: true })
const page = await browser.newPage({ viewport: { width: 850, height: 490 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.toString()))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  const g = new Race(1, () => {}, true)
  while (!g.player.finish) {
    const e = g.layout.find((a) => a.s > g.player.s - 5)
    const x = e ? lanes[e.lane] : 0
    g.step(STEP, { steer: clamp((x - g.player.x - 0.09 * g.player.vx) * 0.5, -1, 1), boost: true })
    sampleReplay(g)
  }
  const run = { time: g.player.finish, splits: g.splitTimes, replay: g.replay }
  await page.addInitScript(
    (data) => localStorage.setItem('solar-rush-profile-1', JSON.stringify(data)),
    { index: 1, quality: 2, solo: true, soloRecords: [null, run, null] }
  )
  if (!process.env.URL)
    await page.route('**/*', (route) =>
      route.fulfill({
        path: resolve(process.env.BUILD || 'dist', 'index.html'),
        contentType: 'text/html'
      })
    )
  await page.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await page.locator('body[data-mode="menu"]').waitFor({ state: 'attached' })
  assert.equal(await page.locator('#startLabel').textContent(), 'Zeitfahren')
  await page.keyboard.press('Enter')
  await page.locator('body[data-mode="race"]').waitFor({ state: 'attached' })
  assert.equal(await page.locator('#pos').textContent(), 'Geist')
  await page.waitForSelector('#lapInfo.pace:visible')
  assert.match(await page.locator('#lapInfo').textContent(), /^[±+−]\d+,\d{2} s$/)
  await page.waitForTimeout(1300)
  await page.screenshot({ path: output + '/ghost.png' })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  await page.screenshot({ path: output + '/panel.png' })
  assert.deepEqual(errors, [])
  console.log('Ghost replay and pause on Neon Rift passed.')
} finally {
  console.log(errors)
  await browser.close()
}
