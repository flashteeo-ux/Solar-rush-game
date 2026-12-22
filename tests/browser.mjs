// Smoke test against the actual production file, including a full race.
// BROWSER_PATH may point to any compatible Chromium executable.
import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const output = process.env.SHOTS || 'test-results'
await mkdir(output, { recursive: true })
const errors = []
const url = process.env.URL || 'http://localhost:4179/'
const context = await browser.newContext({ viewport: { width: 800, height: 450 } })
const page = await context.newPage()
page.setDefaultTimeout(42000)
const click = async (name) =>
  page
    .locator('button[data-do="' + name + '"]:visible')
    .first()
    .click()
const state = async (mode) =>
  page.locator('body[data-mode="' + mode + '"]').waitFor({ state: 'attached' })
const text = (sel) => page.locator(sel).textContent()
const shot = async (name) => page.screenshot({ path: output + '/' + name + '.png', timeout: 30000 })
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  if (!process.env.URL) {
    // Supply only the built HTML in memory. No server or network dependencies.
    await context.route('**/*', (route) => {
      if (route.request().url() === url)
        return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' })
      errors.push('Unexpected request: ' + route.request().url())
      return route.abort()
    })
    await context.setOffline(true)
  }
  await page.goto(url)
  await state('menu')
  await click('atlas')
  await page.locator('[data-do=pick][data-id="0"]').click()
  await click('sound')
  await click('controls')
  assert.match(await text('#modal section'), /Gamepad/)
  await page.keyboard.press('Escape')
  await click('garage')
  await page.locator('[data-do=preview][data-id="4"]').click()
  assert.match(await text('#garage p'), /Helio Peaks/)
  await page.locator('[data-do=preview][data-id="1"]').click()
  await click('equip')
  await state('menu')
  await click('next')
  assert.equal(await text('#title'), 'Neon Rift')
  await click('settings')
  await click('solo')
  await click('quality')
  await click('quality')
  await click('credits')
  assert.match(await text('.credits'), /Permission is hereby granted/)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await state('countdown')
  await page.keyboard.press('Escape')
  await state('pause')
  await click('resume')
  await state('race')
  assert.equal(await text('#pos'), 'Solo')
  await page.keyboard.down('a')
  await page.waitForTimeout(350)
  await page.keyboard.up('a')
  await page.keyboard.press('KeyR')
  await state('countdown')
  await state('race')
  await page.keyboard.press('p')
  await state('pause')
  await click('home')
  await click('settings')
  await click('solo')
  await page.keyboard.press('Escape')
  await click('prev')
  assert.equal(await text('#title'), 'Sol Canyon')
  await click('start')
  await state('race')
  console.log('Menus, garage, solo, keyboard, pause, resume and retry passed. Racing now.')
  await page.keyboard.down('Space')
  await page.waitForTimeout(5700)
  await shot('race')
  console.log('Race clock after first capture:', await text('#time'))
  await page.locator('body[data-mode="finish"]').waitFor({ state: 'attached', timeout: 200000 })
  await page.keyboard.up('Space')
  await shot('result')
  console.log('Finish', await text('#modalTitle'), await text('.summary'))
  await click('advance')
  await state('countdown')
  await page.keyboard.press('Escape')
  await click('home')
  await click('prev')
  const best = await text('#best')
  assert.match(best, /\d\d:\d\d,\d\d\d/)
  await page.reload()
  await state('menu')
  assert.equal(await text('#best'), best)
  assert.deepEqual(errors, [])
  console.log('Offline race, finish, next track and persistence passed.')
} finally {
  if (errors.length) console.log(errors)
  await browser.close()
}
