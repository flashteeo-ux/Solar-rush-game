import { strict as assert } from 'node:assert'
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const out = process.env.SHOTS || 'test-results'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 560 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text())
    }
  })
  await p.route('**/*', (r) =>
    r.fulfill({ path: (process.env.BUILD || 'dist') + '/index.html', contentType: 'text/html' })
  )
  await p.addInitScript(() => {
    if (!localStorage.getItem('solar-rush-profile-1'))
      localStorage.setItem('solar-rush-profile-1', JSON.stringify({ quality: 2, mute: true }))
  })
  await p.goto('http://localhost:4166/')
  await p.waitForSelector('#lobby:visible', { timeout: 60000 })
  console.log('Game loaded')
  await p.evaluate(() => {
    const click = (s) => document.querySelector(s).click()
    click('[data-do=garage]')
    click('[data-do=preview][data-id="3"]')
    click('#tune')
    click('[data-skip="-1"]')
    click('#carPack')
    click('[data-model="1"]')
    click('#carPack')
    if (document.querySelector('[name=preset]').value !== '81') throw Error('Factory paint')
    click('[data-set="3"]')
    click('[data-paint="119"]')
    for (const [key, value] of [
      ['airframe', 26],
      ['pigment', 5],
      ['engine', 2],
      ['wing', 1],
      ['number', 42]
    ]) {
      const select = document.querySelector('#workshop [name=' + key + ']')
      select.value = value
      select.dispatchEvent(new Event('change'))
    }
    const input = document.querySelector('#workshop input')
    input.value = '#00cdea'
    input.dispatchEvent(new Event('input'))
  })
  const check = () => p.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')).workshop)
  const setup = await check()
  assert.equal(setup.preset, 119)
  assert.equal(setup.airframe, 26)
  assert.equal(setup.pigment, 5)
  assert.equal(setup.colors[0], '#00cdea')
  assert.equal(setup.number, 42)
  assert.equal(setup.enabled, true)
  await p.screenshot({ path: out + '/workshop.png' })
  console.log('Applied preset and custom parts')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.screenshot({ path: out + '/workshop-mobile.png' })
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    const fits = await p.locator('#workshop').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
    assert.ok(fits, 'Werkstatt passt bei ' + width + ' px')
    await p.locator('#done').scrollIntoViewIfNeeded()
    assert.ok(await p.locator('#done').isVisible())
  }
  await p.reload()
  await p.waitForSelector('#lobby:visible', { timeout: 60000 })
  await p.evaluate(() => document.querySelector('[data-do=garage]').click())
  assert.equal(await p.locator('#garage h2').textContent(), 'Lack · Eigenes Design')
  assert.deepEqual(await check(), setup)
  await p.evaluate(() => {
    const click = (s) => document.querySelector(s).click()
    click('#tune')
    click('#stock')
    click('#done')
  })
  assert.equal((await check()).enabled, false)
  assert.equal(await p.locator('#garage h2').textContent(), 'Lack · Solaris')
  assert.deepEqual(errors, [])
  console.log('Workshop applied after reload. Stock paint restored.')
} finally {
  await browser.close()
}
