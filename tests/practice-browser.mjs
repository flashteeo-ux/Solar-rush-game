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
  viewport: { width: 320, height: 568 },
  hasTouch: true,
  reducedMotion: 'reduce'
})
const errors = []
page.on('pageerror', (e) => errors.push(e.toString()))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.setDefaultTimeout(60000)
const click = (name) =>
  page
    .locator('[data-do=' + name + ']:visible')
    .first()
    .click()
const mode = (name) => page.locator('body[data-mode=' + name + ']').waitFor({ state: 'attached' })
const shot = (name) => page.screenshot({ path: output + '/' + name + '.png' })
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')))
try {
  await page.addInitScript(
    (data) => localStorage.setItem('solar-rush-profile-1', JSON.stringify(data)),
    { index: 4, quality: Number(process.env.QUALITY || 2), mute: true }
  )
  if (!process.env.URL)
    await page.route('**/*', (r) =>
      r.fulfill({ path: resolve('dist', 'index.html'), contentType: 'text/html' })
    )
  await page.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await mode('menu')
  await click('modes')
  await click('practice')
  assert.equal(await page.locator('#trainingGrid button').count(), 4)
  assert.equal(await page.locator('#trainingGrid [data-medal]').count(), 4)
  await shot('sectors')
  assert.ok(await page.locator('#modal section').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await click('showLine')
  assert.equal((await saved()).showLine, false)
  await click('showLine')
  assert.equal((await saved()).showLine, true)
  console.log('Mobile sector menu OK')
  await page.setViewportSize({ width: 720, height: 400 })
  await click('runSector')
  await mode('race')
  await page.waitForSelector('#lapInfo.pace')
  assert.equal(await page.locator('#pos').textContent(), 'S1')
  await page.waitForFunction(() => parseInt(document.querySelector('#lapInfo').textContent) < 480)
  await shot('loop')
  assert.equal(
    await page.locator('#game').getAttribute('data-renderer'),
    process.env.QUALITY === '1' ? 'Detail GL' : 'Vector GL'
  )
  await page.waitForFunction(() => parseInt(document.querySelector('#lapInfo').textContent) < 155)
  await shot('gate')
  await mode('finish')
  await shot('result')
  await page.waitForSelector('.trainingGoal')
  const profile = await saved()
  assert.ok(profile.training[16] > 0)
  assert.ok(profile.calm)
  assert.equal(profile.lastTrack, null)
  assert.equal(profile.xp, 0)
  assert.equal(profile.records[4], null)
  assert.equal(profile.soloRecords[4], null)
  console.log('Training timer and save OK')
  await click('reel')
  await page.keyboard.press('Space')
  const list = page.locator('#reelTools select')
  const cues = await list.locator('option').allTextContents()
  assert.ok(cues.at(-1).includes('Ziel'))
  await list.selectOption({ index: cues.length - 1 })
  await page.waitForFunction(() => Number(document.querySelector('#review input').value) > 3000)
  const seek = await page.locator('#review input').inputValue()
  await page.keyboard.press('c')
  await click('viewReel')
  await page.waitForTimeout(300)
  assert.equal(await page.locator('#review input').inputValue(), seek)
  await shot('reel')
  await page.setViewportSize({ width: 320, height: 568 })
  await shot('reel-mobile')
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector('#reelTools').getBoundingClientRect().right <
        document.querySelector('#reelExit').getBoundingClientRect().left
    )
  )
  await page.keyboard.press('Escape')
  await click('restart')
  await mode('race')
  await page.waitForSelector('#lapInfo.pace')
  assert.match(await page.locator('#lapInfo').textContent(), /^[±+−]\d+,\d{2} s$/)
  await page.keyboard.press('Escape')
  await mode('pause')
  await click('showLine')
  assert.equal((await saved()).showLine, false)
  await click('settings')
  await click('calm')
  assert.equal((await saved()).calm, false)
  await page.keyboard.press('Escape')
  await click('home')
  await mode('menu')
  await page.keyboard.press('Enter')
  await mode('race')
  await page.waitForFunction(() => document.querySelector('#pos').textContent.includes('/'))
  assert.deepEqual(errors, [])
  console.log('Replay, ghost, calm setting and return to regular race OK')
} finally {
  console.log(errors)
  await shot('last')
  await browser.close()
}
