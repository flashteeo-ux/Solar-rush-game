import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const dir = process.env.SHOTS || 'test-results'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1200, height: 675 } })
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
  await page.waitForSelector('#lobby:visible', { timeout: 45000 })
  await shot('cover')
  await page.setViewportSize({ width: 600, height: 360 })
  await click('modes')
  await click('daily')
  await click('launchDaily')
  await page.waitForSelector('body[data-mode=finish]', { state: 'attached', timeout: 180000 })
  assert.equal(await page.locator('.sectors').evaluate((el) => el.children.length), 4)
  await shot('sprint')
  await click('home')
  await page.reload()
  await page.waitForSelector('#lobby:visible')
  await click('modes')
  await click('daily')
  assert.match(await page.locator('[data-do=launchDaily]').textContent(), /Geist schlagen/)
  assert.deepEqual(errors, [])
  console.log('Daily finish, sector times and saved ghost passed')
} finally {
  await browser.close()
}
