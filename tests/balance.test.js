import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'
import { objectiveMet } from '../src/challenges.js'

for (const [v, track] of tracks.entries()) {
  test(track.name + ' / steering matters and every objective can be won', () => {
    for (const profile of ['idle', 'straight', 'expert']) {
      const game = new Race(v)
      while (!game.player.finish && game.time < 130) {
        const row = game.layout.find((row) => row.s > game.player.s - 6)
        const target = row ? lanes[row.lane] : 0
        const planned = target - game.player.x - 0.09 * game.player.vx
        game.step(STEP, {
          steer: profile === 'expert' ? clamp(planned * 0.5, -1, 1) : 0,
          boost: profile !== 'idle'
        })
      }
      assert.ok(game.player.finish > 0)
      if (profile === 'expert') assert.equal(game.position, 1)
      else assert.ok(game.position > 3, profile + ' must not reach the podium')
      if (profile === 'expert') assert.equal(objectiveMet(game), true)
    }
  })
}
