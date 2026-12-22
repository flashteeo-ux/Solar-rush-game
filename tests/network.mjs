import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
const dir = process.env.SHOTS || 'test-results'
await mkdir(dir, { recursive: true })
const errors = []
let server
if (!process.env.URL) {
  const cwd = await mkdtemp(dir + '/server-')
  await mkdir(cwd + '/dist')
  const { copyFile } = await import('node:fs/promises')
  await copyFile((process.env.BUILD || 'dist') + '/index.html', cwd + '/dist/index.html')
  server = spawn(process.execPath, [resolve('server/local.js')], {
    cwd,
    env: { ...process.env, PORT: '4176' },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  await once(server.stdout, 'data')
}
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
try {
  const make = async () => {
    const page = await browser.newPage({ viewport: { width: 650, height: 420 } })
    page.setDefaultTimeout(55000)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    page.on('response', async (r) => {
      if (!r.ok()) console.log(r.status(), r.url(), await r.text().catch(() => ''))
    })
    await page.addInitScript(() =>
      localStorage.setItem('solar-rush-profile-1', JSON.stringify({ quality: 2, mute: true }))
    )
    await page.goto(process.env.URL || 'http://127.0.0.1:4176/')
    await page.waitForSelector('#lobby:visible')
    await page.locator('[data-do=online]').evaluate((b) => b.click())
    await page.waitForSelector('#roomKey')
    return page
  }
  const click = (p, id) => p.locator('[data-net=' + id + ']').evaluate((b) => b.click())
  const [a, b] = await Promise.all([make(), make()])
  await a.screenshot({ path: dir + '/online.png' })
  await click(a, 'create')
  await a.waitForSelector('#pilots')
  const code = (await a.locator('#modalTitle').textContent()).split(' ')[1]
  console.log('Room', code)
  await b.locator('#roomKey').fill(code)
  await click(b, 'join')
  await a.waitForSelector('[data-net=go]:enabled')
  await a.screenshot({ path: dir + '/lobby.png' })
  // Simulate a slow response to a room refresh concurrent with the host's click.
  let holding = false
  await a.route('**/api/race', async (route) => {
    if (!holding && route.request().postDataJSON().op === 'sync') {
      holding = true
      await new Promise((resolve) => setTimeout(resolve, 2500))
    }
    await route.continue()
  })
  await a.waitForRequest((r) => r.url().endsWith('/api/race') && r.postDataJSON().op === 'sync')
  await click(a, 'go')
  await Promise.all([a, b].map((p) => p.waitForSelector('body[data-mode=race]', { state: 'attached' })))
  await a.keyboard.down('Space')
  console.log('Racing')
  await a.waitForTimeout(4500)
  await a.screenshot({ path: dir + '/inverted.png' })
  await b.screenshot({ path: dir + '/chasing.png' })
  for (const p of [a, b]) {
    assert.equal(await p.locator('#radar i').count(), 2)
    assert.ok(
      parseFloat(
        await p
          .locator('#radar i')
          .nth(1)
          .evaluate((n) => n.style.left)
      ) > 0
    )
  }
  await Promise.all(
    [a, b].map((p) => p.waitForSelector('#finishes .net-row:nth-child(2)', { timeout: 120000 }))
  )
  await a.screenshot({ path: dir + '/online-end.png' })
  assert.equal(
    (await a.locator('#finishes').textContent()).replace(' · Du', ''),
    (await b.locator('#finishes').textContent()).replace(' · Du', '')
  )
  await click(a, 'rank')
  await a.waitForSelector('[data-net=menu]')
  assert.equal(await a.locator('.net-row').count(), 2)
  await a.screenshot({ path: dir + '/ranks.png' })
  assert.deepEqual(errors, [])
  console.log(
    'Two simultaneous clients, moving remote ships, identical results and persistent leaderboard passed'
  )
} finally {
  await browser.close()
  server?.kill()
}
