import { chromium } from '@playwright/test'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const out = process.env.SHOTS || 'test-results/showroom'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 780 }, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  await p.route('**/*', (r) =>
    r.fulfill({ path: resolve(process.env.BUILD || 'dist', 'index.html'), contentType: 'text/html' })
  )
  await p.addInitScript(() => {
    if (!localStorage.getItem('solar-rush-profile-1'))
      localStorage.setItem('solar-rush-profile-1', JSON.stringify({ mute: true, quality: 2 }))
  })
  p.setDefaultTimeout(60000)
  const check = () => p.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')))
  const tap = (s) => p.locator(s).first().tap()
  const open = () => tap('[data-do=garage]')
  const shot = async (name) => {
    await p.waitForTimeout(350)
    await p.screenshot({ path: out + '/' + name + '.png' })
  }
  await p.goto('http://localhost:4181/')
  await open()
  await shot('entry')
  assert.equal(await p.locator('[data-vehicle]').count(), 10)
  await tap('[data-vehicle="17"]')
  await tap('#starCar')
  await shot('desktop')
  await tap('#tune')
  await p.selectOption('[name=preset]', '114')
  await p.selectOption('[name=number]', '45')
  await tap('#restoreSetup')
  assert.equal((await check()).workshop.preset, 80)
  await p.selectOption('[name=preset]', '88')
  await tap('#done')
  await tap('[data-vehicle="18"]')
  assert.equal((await check()).workshop.preset, 81)
  await tap('[data-kind=favorites]')
  await tap('[data-vehicle="17"]')
  assert.equal((await check()).workshop.preset, 88)
  await tap('[data-kind=gliders]')
  await p.locator('[data-vehicle="15"]').evaluate((b) => b.click())
  assert.match(await p.locator('#vehicleStatus').textContent(), /Fahrzeuglevel/)
  assert.equal((await check()).workshop.airframe, 17)
  await tap('[data-kind=cars]')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [640, 320]
  ]) {
    await p.setViewportSize({ width, height })
    await shot('garage-' + width)
    assert.ok(await p.locator('#garage').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    assert.ok(await p.locator('#vehicleList').evaluate((el) => el.scrollWidth > el.clientWidth))
    const box = await p.locator('#pitStart').boundingBox()
    assert.ok(box.y + box.height <= height)
  }
  await p.reload()
  await open()
  assert.equal(await p.locator('.pitName strong').textContent(), 'Stratos GT')
  assert.equal(await p.locator('#starCar').getAttribute('aria-pressed'), 'true')
  await tap('[data-shift="1"]')
  await p.waitForFunction(() => document.querySelector('#vehicleList').scrollLeft > 50)
  await p.locator('[data-vehicle="20"]').focus()
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Enter')
  assert.equal((await check()).workshop.airframe, 21)
  const swatch = (id) => tap('[data-do=preview][data-id="' + id + '"]')
  await swatch(2)
  assert.equal(await p.locator('#pitStart').textContent(), 'Vorschau beenden')
  await tap('#pitStart')
  assert.equal((await check()).workshop.airframe, 21)
  await swatch(0)
  assert.equal(await p.locator('#pitStart').textContent(), 'Mit Solaris starten')
  await tap('#tune')
  await tap('#done')
  await swatch(1)
  assert.equal(await p.locator('#pitStart').textContent(), 'Mit Volt starten')
  await tap('#pitStart')
  const saved = await check()
  assert.equal(saved.paint, 1)
  assert.equal(saved.workshop.airframe, 21)
  assert.equal(saved.workshop.colors[0], '#dbfb15')
  await p.waitForSelector('body[data-mode=race]', { state: 'attached' })
  await shot('race')
  assert.deepEqual(errors, [])
  console.log('Showroom, favorites, saved designs, restore, mobile, keyboard and quick race OK')
} finally {
  await browser.close()
}
