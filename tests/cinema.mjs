import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const dir = process.env.SHOTS || 'test-results/cinema'
await mkdir(dir, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }))
  await page.goto(process.env.URL || 'http://localhost:5123/src/main.js')
  await page.evaluate(async () => {
    document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100%;height:100%"></canvas>'
    const { createWorld } = await import('/src/scene.js'),
      { Race } = await import('/src/race.js')
    const world = await createWorld(document.querySelector('canvas'))
    window.shoot = async (v, menu) => {
      const race = new Race(v)
      world.setTrack(race)
      world.paint(
        0,
        v === 82 ? { enabled: true, pigment: 1, number: 9, airframe: 4, wing: 3, engine: 3 } : undefined
      )
      Object.assign(race.player, { s: menu ? 0 : 347, v: 112, boost: !menu })
      race.enemies.forEach((e, i) => Object.assign(e, { s: 363 + i * 14, x: i % 2 ? 5 : -5, v: 100 }))
      if (!menu) race.combat = { shots: [], explosions: [{ s: 362, x: 7, age: 0.15, duration: 0.65 }] }
      const samples = []
      for (let i = 0; i < 5; i++) {
        await new Promise(requestAnimationFrame)
        samples.push(performance.now())
        world.render(race, 2 + i / 60, menu, false, 0, menu ? 0 : 0.45)
      }
      return Math.round(3000 / (samples[4] - samples[1]))
    }
  })
  for (const pair of [
    [0, 1],
    [0, 0],
    [82, 0]
  ]) {
    console.log(pair, await page.evaluate((p) => window.shoot(...p), pair))
    await page.screenshot({ path: dir + '/' + pair.join('-') + '.png' })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
