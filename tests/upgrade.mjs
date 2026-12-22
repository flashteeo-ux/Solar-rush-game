import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const dir = process.env.SHOTS || 'test-results'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const page = await browser.newPage({ viewport: { width: 850, height: 500 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const shot = async (name) => {
  await page.waitForTimeout(550)
  await page.screenshot({ path: dir + '/' + name + '.png' })
}
const click = async (name) => {
  console.log(name)
  await page.evaluate(
    (n) =>
      Array.from(document.querySelectorAll('[data-do]'))
        .find((b) => b.dataset.do === n && b.getClientRects().length)
        .click(),
    name
  )
}
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await page.waitForSelector('#lobby:visible', { timeout: 12000 })
  await page.waitForSelector('#title:text("Velocity Bay")')
  await shot('harbor')
  await click('garage')
  await page
    .locator('[data-do=kit]')
    .nth(2)
    .evaluate((b) => b.click())
  await shot('titan')
  await click('back')
  await click('modes')
  await click('cup')
  await click('runCup')
  assert.match(await page.locator('#lapInfo').innerText(), /1\/24/)
  await page.keyboard.press('Escape')
  await click('home')
  await click('career')
  await click('back')
  await page.evaluate(() => {
    const key = 'solar-rush-profile-1',
      p = JSON.parse(localStorage.getItem(key))
    p.rounds = Array.from({ length: 23 }, () => Array.from({ length: 14 }, (_, i) => i))
    p.quality = 2
    localStorage.setItem(key, JSON.stringify(p))
  })
  await page.setViewportSize({ width: 720, height: 440 })
  await page.reload()
  await page.waitForSelector('#lobby:visible')
  await click('modes')
  await click('cup')
  await shot('cup')
  await click('runCup')
  assert.match(await page.locator('#lapInfo').innerText(), /24\/24/)
  await page.keyboard.press('c')
  await page.waitForSelector('body[data-mode=race]', { state: 'attached' })
  await shot('cityrace')
  await page.waitForSelector('body[data-mode=finish]', { state: 'attached', timeout: 180000 })
  assert.equal(await page.locator('#modalTitle').textContent(), 'Pokalsieg!')
  await shot('champion')
  await click('home')
  await page.reload()
  await page.waitForSelector('#lobby:visible')
  await click('career')
  assert.equal(await page.locator('.summary strong').last().textContent(), '1')
  assert.deepEqual(errors, [])
  console.log('Chassis, new course, championship resume, final and win persistence passed')
} finally {
  await browser.close()
}
