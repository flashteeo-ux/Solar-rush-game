import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const output = process.env.SHOTS || 'test-results'
await mkdir(output, { recursive: true })
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true
})
const cdp = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (e) => errors.push(e.toString()))
const tap = (name) =>
  page
    .locator('[data-do="' + name + '"]:visible')
    .first()
    .tap()
const snap = async (name) => {
  await page.waitForTimeout(450)
  await page.screenshot({ path: output + '/' + name + '.png' })
}
const state = async (mode) =>
  page.locator('body[data-mode="' + mode + '"]').waitFor({ state: 'attached' })
try {
  if (!process.env.URL)
    await page.route('**/*', (r) =>
      r.fulfill({ path: resolve(process.env.BUILD || 'dist', 'index.html'), contentType: 'text/html' })
    )
  await page.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await state('menu')
  await snap('mobile')
  await tap('next')
  await tap('garage')
  await snap('mobileGarage')
  await tap('back')
  await tap('controls')
  await snap('mobileHelp')
  await tap('back')
  await tap('start')
  await state('race')
  await page.waitForSelector('#lineGuide:visible')
  await snap('mobileRace')
  const touches = await page.evaluate(() =>
    ['right', 'boost'].map((k, id) => {
      const b = document.querySelector('[data-hold=' + k + ']').getBoundingClientRect()
      return { id, x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })
  )
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touches })
  assert.equal(await page.locator('.held').count(), 2)
  const left = await page.locator('[data-hold=left]').boundingBox()
  touches[0].x = left.x + left.width / 2
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches })
  await page.waitForSelector('[data-hold=left].held')
  assert.equal(await page.locator('[data-hold=boost].held').count(), 1)
  assert.equal(await page.locator('[data-hold=right].held').count(), 0)
  for (const key of ['brake', 'drift', 'brake', 'boost']) {
    const target = await page.locator('[data-hold=' + key + ']').boundingBox()
    touches[1].x = target.x + target.width / 2
    touches[1].y = target.y + target.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches })
    await page.waitForSelector('[data-hold=' + key + '].held', { timeout: 3000 })
    assert.equal(await page.locator('[data-hold=left].held').count(), 1)
    assert.equal(await page.locator('.held').count(), 2)
  }
  await page.waitForTimeout(320)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.equal(await page.locator('.held').count(), 0)
  await tap('pause')
  await state('pause')
  await snap('mobilePause')
  await tap('home')
  await tap('next')
  await page.setViewportSize({ width: 844, height: 390 })
  await snap('landscape')
  await tap('start')
  await state('race')
  await page.waitForSelector('#lineGuide:visible')
  await snap('landscapeRace')
  const pair = await page.evaluate(() =>
    ['left', 'drift'].map((key, id) => {
      const b = document.querySelector('[data-hold=' + key + ']').getBoundingClientRect()
      return { id, x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })
  )
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pair })
  await page.waitForFunction(
    () => parseInt(document.querySelector('#speed').dataset.drift.split(' ')[1]) >= 11,
    null,
    { polling: 16, timeout: 4000 }
  )
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForSelector('#speed.bursting', { timeout: 3000 })
  await page.waitForSelector('#slideMeter[data-stage=burst]:visible', { timeout: 2000 })
  await page.screenshot({ path: output + '/released.png' })
  await tap('pause')
  await tap('settings')
  await tap('guidance')
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')).guidance),
    false
  )
  await tap('back')
  await tap('resume')
  await state('race')
  await page.waitForSelector('#lineGuide[hidden]', { state: 'attached' })
  assert.deepEqual(errors, [])
  console.log('Two-finger touch, pause, track switch, landscape and portrait passed.')
} finally {
  console.log(errors)
  await browser.close()
}
