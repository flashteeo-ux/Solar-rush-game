import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { sampleReplay } from '../src/replay.js'
import { decodeDuel } from '../src/duel.js'
const shots = process.env.SHOTS || 'test-results/duel'
await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const errors = []
const home = 'https://example.org/'
const make = async (data) => {
  const page = await browser.newPage({ viewport: { width: 354, height: 688 }, hasTouch: true })
  page.setDefaultTimeout(105000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript((p) => localStorage.setItem('solar-rush-profile-1', JSON.stringify(p)), {
    quality: 2,
    mute: true,
    ...data
  })
  await page.route('**/*', (r) => {
    if (r.request().resourceType() !== 'document') errors.push(r.request().url().slice(0, 80))
    return r.fulfill({ path: resolve('dist/index.html'), contentType: 'text/html' })
  })
  return page
}
const click = (p, n) =>
  p
    .locator('[data-do=' + n + ']:visible')
    .first()
    .click()
const screenshot = (p, n) => p.screenshot({ path: shots + '/' + n + '.png' })
const profile = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')))
let page
try {
  const g = new Race(0, () => {}, true)
  while (!g.player.finish) {
    const next = g.layout.find((e) => e.s > g.player.s - 5)
    g.step(STEP, {
      steer: clamp(((lanes[next?.lane] || 0) - g.player.x - 0.09 * g.player.vx) * 0.5, -1, 1),
      boost: true
    })
    sampleReplay(g)
  }
  const run = { time: g.player.finish, replay: g.replay, splits: g.splitTimes }
  const sender = await make({ index: 0, soloRecords: [run] })
  page = sender
  await sender.goto(home)
  await click(sender, 'modes')
  await click(sender, 'duels')
  await click(sender, 'shareDuel')
  const link = await sender.inputValue('.duelShare input')
  assert.equal(decodeDuel(link).index, 0)
  await screenshot(sender, 'share')
  await sender.close()
  console.log('Solo record shared', link.length, 'characters')
  page = await make({ index: 1, solo: false })
  await page.goto(link)
  await page.waitForSelector('#duelStatus.valid')
  assert.match(await page.locator('#duelStatus').textContent(), /Sol Canyon/)
  await screenshot(page, 'invite')
  assert.ok(await page.locator('#modal section').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.fill('#duelCode', link.slice(0, -4))
  assert.equal(await page.locator('#duel button[type=submit]').isDisabled(), true)
  await page.fill('#duelCode', link)
  await page.setViewportSize({ width: 720, height: 414 })
  await page.locator('#duel button[type=submit]').click()
  await page.waitForSelector('#lapInfo.pace')
  assert.equal(await page.textContent('#pos'), 'Duell')
  assert.ok(!(await profile(page)).soloRecords[0])
  await screenshot(page, 'racing')
  console.log('Duel started with separate profile')
  await page.waitForSelector('.duelScore')
  assert.match(await page.textContent('.duelScore'), /Rückstand/)
  const after = await profile(page)
  assert.ok(after.soloRecords[0].time > run.time)
  assert.equal(after.solo, false)
  assert.equal(after.index, 1)
  assert.equal(after.records[0], null)
  await screenshot(page, 'result')
  await click(page, 'shareDuel')
  const reply = decodeDuel(await page.inputValue('.duelShare input'))
  assert.equal(reply.time, Math.round(after.soloRecords[0].time * 1000) / 1000)
  await page.setViewportSize({ width: 320, height: 660 })
  assert.ok(await page.locator('#modal section').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.locator('.duelGraph').scrollIntoViewIfNeeded()
  await screenshot(page, 'gap')
  const sector = await page.locator('.duelGraph button').getAttribute('data-id')
  const delta = await page
    .locator('.sectors span')
    .nth(Number(sector) - 1)
    .textContent()
  assert.ok((await page.locator('.duelGraph button').textContent()).includes(delta.slice(1)))
  await page.locator('.duelGraph button').click()
  await page.waitForFunction((s) => document.querySelector('#pos').textContent === 'S' + s, sector)
  await page.waitForSelector('[data-do=duelRematch]')
  await click(page, 'duelRematch')
  await page.waitForSelector('#lapInfo.pace')
  assert.equal(await page.textContent('#pos'), 'Duell')
  assert.deepEqual((await profile(page)).soloRecords[0], after.soloRecords[0])
  console.log('Training and rematch against the same ghost OK')
  await page.keyboard.press('Escape')
  await click(page, 'home')
  await page.waitForSelector('#lobby:visible')
  assert.equal(await page.textContent('#title'), 'Neon Rift')
  assert.deepEqual(errors, [])
  console.log('Reply, local record isolation, results and menu restored')
} finally {
  if (page && !page.isClosed()) await screenshot(page, 'last')
  if (errors.length) console.log(errors)
  await browser.close()
}
