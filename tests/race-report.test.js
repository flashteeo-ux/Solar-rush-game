import test from 'node:test'
import assert from 'node:assert/strict'
import { RaceReport } from '../src/race-report.js'
test('Race report separates frame pacing, acknowledgments, retries and server duration', () => {
  const run = new RaceReport()
  assert.equal(run.html(), '')
  for (let i = 0; i <= 60; i++) run.frame((i * 1000) / 60)
  assert.equal(run.fps, 60)
  assert.equal(run.frames.percentile(0.95), 17)
  for (let i = 0; i < 20; i++)
    run.reply(i * 50, i === 19 ? 730 : 180, i === 19 ? 'HTTP' : 'WS', 151, i % 2 === 0)
  assert.equal(run.replies.percentile(0.95), 180)
  assert.equal(run.server.size, 19)
  assert.equal(run.updates.percentile(0.5), 100)
  assert.match(run.html(), /60 FPS · 180 ms/)
  assert.match(run.html(), /19 \/ 1/)
  assert.match(run.html(), /Server brauchte/)
})
test('HTTP-only race keeps graphics and server time independent', () => {
  const run = new RaceReport()
  run.reply(100, 175, 'HTTP', undefined, true)
  assert.doesNotMatch(run.html(), /FPS|WS-Median|NaN/)
  run.frame(0)
  run.frame(25)
  assert.match(run.html(), /40 FPS/)
  assert.match(run.html(), /Performance/)
})
