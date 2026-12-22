import { chromium } from '@playwright/test'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const shots = process.env.SHOTS || 'test-results'
mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const p = await browser.newPage({ viewport: { width: 640, height: 360 } })
const errors = []
p.on('pageerror', (e) => errors.push(e))
await p.addInitScript(() =>
  localStorage.setItem('solar-rush-profile-1', JSON.stringify({ quality: 2, mute: true }))
)
await p.route('**/*', (r) =>
  r.fulfill({
    body: readFileSync((process.env.BUILD || 'dist') + '/index.html'),
    contentType: 'text/html'
  })
)
p.setDefaultTimeout(160000)
const press = async (selector) =>
  p
    .locator(selector)
    .first()
    .evaluate((b) => b.click())
const shot = async (name) => {
  await p.screenshot({ path: shots + '/' + name + '.png' })
  console.log(name)
}
try {
  await p.goto('http://localhost:4184/')
  await p.waitForSelector('#lobby:visible')
  await shot('rocket-menu')
  await p.setViewportSize({ width: 540, height: 348 })
  await press('[data-do=rocket]')
  await press('#modal [data-do=skill]')
  await press('[data-do=launchRocket]')
  await p.waitForSelector('body[data-mode=race]', { state: 'attached' })
  await p.keyboard.press('e')
  await p.waitForFunction(() => document.querySelector('#ammoLabel').textContent === '2 / 4')
  await p.locator('[data-hold=shield]').click()
  await p.waitForFunction(() => document.querySelector('#chargeLabel').textContent !== 'Schild')
  await shot('rocket5')
  await p.keyboard.press('Escape')
  await press('[data-do=home]')
  await press('[data-do=start]')
  await p.waitForSelector('body[data-mode=countdown]', { state: 'attached' })
  assert.equal(await p.locator('#arsenal').isVisible(), false)
  assert.deepEqual(errors, [])
  console.log('Rocket, shield, normal restart OK')
} finally {
  console.log(errors)
  await browser.close()
}
