// Build the real UI and racing logic, excluding only WebGL. No dev server required.
import { build } from 'vite'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
const dir = resolve(process.env.SHOTS || 'test-results/tour')
await mkdir(dir, { recursive: true })
await build({
  logLevel: 'warn',
  build: { outDir: dir, emptyOutDir: false },
  plugins: [
    {
      name: 'tour-scene',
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
  for (const [width, height] of [
    [320, 568],
    [640, 320],
    [320, 666],
    [1280, 720]
  ]) {
    const page = await browser.newPage({ hasTouch: width < 1000, viewport: { width, height } })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    page.setDefaultTimeout(5000)
    await page.route('**/*', (r) =>
      r.fulfill({ path: resolve(dir, 'index.html'), contentType: 'text/html' })
    )
    await page.goto('http://localhost:4181/')
    await page.waitForSelector('#lobby:visible')
    const click = (id) =>
      page
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .click()
    const esc = () => page.keyboard.press('Escape')
    const check = async (label) => {
      const issues = await page.evaluate(() =>
        [...document.querySelectorAll('#modal section, #garage, #photo')]
          .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 2)
          .map((n) => [n.id, n.clientWidth, n.scrollWidth])
      )
      await page.screenshot({ path: resolve(dir, label + width + '.png') })
      if (issues.length) errors.push([label, issues])
    }
    await check('home' + height)
    const launch = page.locator('#launch')
    const overlap = async (a, b) => {
      const A = await page.locator(a).boundingBox(),
        B = await page.locator(b).boundingBox()
      assert.ok(
        A.y + A.height <= B.y || B.y + B.height <= A.y || A.x + A.width <= B.x || B.x + B.width <= A.x,
        a + ' overlaps ' + b + ' at ' + width + 'x' + height
      )
    }
    await overlap('#launch', 'nav')
    await overlap('#launch', '#track')
    await launch.focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('#briefing')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.do), 'start')
    await check('briefing' + height)
    await esc()
    assert.ok(await launch.evaluate((b) => b === document.activeElement))
    await launch.click()
    await page.click('#modal [data-do=start]')
    await page.waitForSelector('#hud:visible')
    await check('hud' + height)
    await page.waitForSelector('[data-hold=mod1]', { timeout: 10000 })
    if (width < 1000) await page.tap('[data-hold=mod1]')
    else await page.keyboard.press('1')
    await page.waitForSelector('[data-hold=mod1].active')
    await overlap('#modules', '#pause')
    if (width < 1000) await overlap('#modules', '#driving')
    await check('cloak' + height)

    if (width < 1000) await overlap('#driving', '#power')
    await esc()
    await click('home')
    await click('settings')
    await click('abilities')
    await page.click('[data-do=assign][data-id="4"]')
    await check('abilities' + height)
    await esc()
    await esc()
    const title = await page.locator('#title').textContent()
    await click('next')
    await page.reload()
    await page.waitForSelector('#lobby:visible')
    assert.notEqual(await page.locator('#title').textContent(), title)
    assert.ok((await launch.textContent()).includes(title))
    await launch.click()
    await page.waitForSelector('#hud:visible')
    await page.waitForSelector('[data-hold=mod1]:visible')
    assert.match(await page.locator('[data-hold=mod1]').textContent(), /Nachbrenner/)
    await page.keyboard.press('1')
    await page.waitForSelector('[data-hold=mod1].active')
    assert.equal(await page.locator('#lapInfo').textContent(), title)
    await esc()
    await click('home')
    await page
      .locator('#title')
      .evaluate((el) => (el.textContent = 'Überlange Streckenbezeichnung '.repeat(5)))
    await overlap('#launch', '#track')
    await click('atlas')
    await check('atlas' + height)
    await page.fill('#trackSearch', 'bEyOnD')
    assert.equal(await page.locator('.courseCard:visible').count(), 1)
    await page.click('.favorite:visible')
    await page.fill('#trackSearch', '')
    await page.click('[data-filter=favorites]')
    assert.equal(await page.locator('.courseCard:visible').getAttribute('data-id'), '99')
    await page.selectOption('#levelFilter', '0')
    await page.click('#resetTracks')
    await page.fill('#trackSearch', '#05')
    await page.press('#trackSearch', 'Enter')
    assert.equal(await page.locator('#title').textContent(), 'Velocity Bay')
    await click('atlas')
    assert.equal(await page.locator('.favorite[aria-pressed=true]').count(), 1)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')).favoriteTracks),
      [99]
    )
    if (height === 320 || height === 568) {
      assert.deepEqual(errors, [])
      console.log('Passed start at', width, height)
      await page.close()
      continue
    }

    assert.equal(await page.locator('[data-do=pick]').count(), 100)
    await page.selectOption('#worldFilter', '11')
    await check('world')
    assert.equal(await page.locator('[data-do=pick]:visible').count(), 12)
    await page.locator('[data-do=pick][data-id="99"]').click()
    assert.match(await page.locator('#index').innerText(), /100/)
    await click('next')
    assert.equal(await page.locator('#title').textContent(), 'Sol Canyon')
    await click('garage')
    await click('sponsors')
    await check('sponsors')
    await page.click('[data-do=signSponsor][data-id="2"]')
    await esc()
    await page.click('#tune')
    await page.selectOption('[name=preset]', '49')
    await page.selectOption('[name=wing]', '2')
    await check('workshop')
    await esc()
    await esc()
    await click('modes')
    await check('modes')
    await page.click('[data-tab=horizon]')
    assert.equal(await page.locator('.eventList button:visible').count(), 6)
    await click('stats')
    await click('claim')
    await check('logbook')
    await page.click('#modal [data-do=modes]')
    await click('contracts')
    await check('contracts')
    assert.equal(await page.locator('.medalSeries li').count(), 200)
    await esc()
    for (const [rule, count] of [
      ['rush', 4],
      ['stunt', 1],
      ['cargo', 5],
      ['team', 14],
      ['boss', 2],
      ['elimination', 14],
      ['squad', 8],
      ['extreme', 14],
      ['royale', 14],
      ['free', 1],
      ['endless', 1],
      ['pursuit', 3],
      ['relay', 1],
      ['editor', 1]
    ]) {
      await click('modes')
      await click(rule)
      if (rule === 'editor') {
        await check('editor')
        const code = await page.inputValue('#labCode')
        await page.click('#labClean')
        assert.notEqual(await page.inputValue('#labCode'), code)
        await page.click('#labUndo')
        assert.equal(await page.inputValue('#labCode'), code)
        await page.click('#labRace')
      }
      await page.waitForSelector('body[data-mode=countdown]', { state: 'attached' })
      assert.equal(await page.locator('#radar i').count(), count)
      if (rule === 'team') {
        await page.keyboard.press('c')
        await page.keyboard.press('c')
        assert.equal(
          await page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')).cockpit),
          true
        )
      }
      await esc()
      if (rule === 'team') {
        await click('photo')
        await page.click('#gridPhoto')
        await page.click('[data-look="1"]')
        await check('photo')
        await esc()
        await page.waitForSelector('#photo', { state: 'detached' })
      }
      await click('home')
    }
    await page.reload()
    await page.waitForSelector('#lobby:visible')
    const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('solar-rush-profile-1')))
    assert.equal(profile.sponsor.contract, 2)
    assert.equal(profile.workshop.preset, 49)
    assert.equal(profile.workshop.wing, 2)
    assert.equal(profile.cockpit, true)
    assert.deepEqual(errors, [])
    console.log('Passed UI at', width, height)
    await page.close()
  }
} finally {
  await browser.close()
}
