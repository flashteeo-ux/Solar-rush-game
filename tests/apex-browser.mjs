import { chromium } from '@playwright/test'
import { build } from 'vite'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
// Accelerate the race clock in isolation. No leaderboard or live API requests.
const outDir = 'stage/apex-test'
await build({
  build: { outDir },
  plugins: [
    {
      name: 'apex-logic',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/src/scene.js'))
          return 'export async function createWorld(){return {render(){},setTrack(){},paint(){},resize(){}}}'
      }
    }
  ]
})
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium'
})
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    let clock = 0
    window.requestAnimationFrame = (cb) => setTimeout(() => cb((clock += 170)), 5)
    localStorage.setItem('solar-rush-profile-1', JSON.stringify({ mute: true }))
  })
  await page.route('http://localhost/', (r) =>
    r.fulfill({ path: resolve(outDir, 'index.html'), contentType: 'text/html' })
  )
  await page.goto('http://localhost/')
  await page.waitForSelector('#lobby:visible')
  for (const [width, height] of [
    [320, 650],
    [380, 790],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height })
    if (width === 320) {
      await page.click('[data-do=modes]')
      await page.click('[data-do=flux]')
      assert.ok(await page.locator('#fxMenu').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      await page.keyboard.press('Escape')
    }
    const level = await page.locator('#career').boundingBox()
    const club = await page.locator('.clubBtn').boundingBox()
    assert.ok(level.x + level.width <= club.x)
  }
  await page.click('[data-do=modes]')
  await page.click('[data-do=storm]')
  await page.click('[data-do=trail][data-id="2"]')
  await page.click('[data-do=stormStart]')
  await page.waitForSelector('[data-do=reel]')
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')))
  const scored = await stored()
  assert.ok(scored.storm.scores[4] > 0)
  assert.equal(scored.trail, 2)
  await page.click('[data-do=reel]')
  await page.waitForSelector('#reelExit')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-do=reel]')
  assert.deepEqual(await stored(), scored)
  await page.click('#modal [data-do=home]')
  await page.click('#fluxBanner')
  assert.equal(await page.locator('.fxClass button').count(), 12)
  assert.equal(await page.locator('.fxClass button:enabled').count(), 4)
  await page.click('[data-do=runFlux][data-id="0"]')
  await page.waitForSelector('#fxFinish')
  assert.equal(await page.locator('.fxMarks i').count(), 10)
  assert.ok(
    await page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')).flux[0].ms > 0)
  )
  await page.click('#fxFinish [data-do=flux]')
  await page.keyboard.press('Escape')
  await page.locator('.clubBtn').click()
  for (let i = 0; i < 3; i++) {
    await page.locator('[data-do=apex][data-id="' + i + '"]').click()
    await page.waitForSelector('.apexResult')
    console.log(i, await page.locator('.apexResult').textContent())
  }
  await page.locator('#modal [data-do=club]').click()
  assert.equal(await page.locator('.leg').count(), 3)
  const times = await page.evaluate(
    () => JSON.parse(localStorage.getItem('solar-rush-profile-1')).apex.times
  )
  assert.ok(times.every((ms) => ms > 5000))
  assert.deepEqual(errors, [])
  console.log('All three legs completed and saved.')
} finally {
  await browser.close()
}
