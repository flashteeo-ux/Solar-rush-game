// Optional visual regression captures for desktop, tablet and short landscape.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
const output = process.env.SHOTS || 'test-results'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.toString()))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await page.waitForSelector('body[data-ready="true"]', { state: 'attached' })
  for (const [width, height] of [
    [1366, 768],
    [1024, 768],
    [820, 940],
    [650, 340],
    [1600, 900]
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(450)
    const issues = await page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter((b) => {
          const r = b.getBoundingClientRect()
          if (!r.width) return false
          // The skewed decorative pseudo-element intentionally extends past
          // its button. Measure the actual label, icons and clickable bounds.
          const range = document.createRange()
          range.selectNodeContents(b)
          const content = range.getBoundingClientRect()
          return (
            r.left < 0 ||
            r.top < 0 ||
            r.bottom > innerHeight ||
            r.right > innerWidth ||
            content.left < r.left - 2 ||
            content.right > r.right + 2 ||
            content.height > r.height + 2
          )
        })
        .map((b) => b.dataset.do)
    )
    if (issues.length) errors.push(width + ': ' + issues)
    await page.screenshot({ path: output + '/solar-rush-' + width + '.png', timeout: 30000 })
    console.log('Captured', width, height)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
