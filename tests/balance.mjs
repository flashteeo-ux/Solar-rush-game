// Deterministic input profiles for comparison, not estimates of player behaviour.
// node tests/balance.mjs > balance.csv
import { Race, STEP, lanes, clamp } from '../src/race.js'
import { tracks } from '../src/course.js'
// node tests/balance.mjs --training > training.csv
import { readLearning, learn, train } from '../src/ai.js'
import { objectiveMet } from '../src/challenges.js'

function waypoint(race) {
  const row = race.layout.find((row) => row.s > race.player.s - 6)
  return row ? lanes[row.lane] : 0
}

function precise(race) {
  const p = race.player
  // Anticipate inertia on release to avoid overshooting into the rail.
  return clamp((waypoint(race) - p.x - p.vx * 0.09) * 0.5, -1, 1)
}

const profiles = [
  ['Ohne Eingabe', () => ({})],
  ['Nur Turbo', () => ({ boost: true })],
  [
    'Einsteiger',
    (race, tick, previous) => {
      // Four discrete left/right decisions per second. No manual turbo.
      if (tick % Math.round(0.25 / STEP)) return previous
      const error = waypoint(race) - race.player.x
      return { steer: Math.abs(error) < 2 ? 0 : Math.sign(error) }
    }
  ],
  ['Präzises Lenken', (race) => ({ steer: precise(race) })],
  ['Lenken und Turbo', (race) => ({ steer: precise(race), boost: true })]
]

function simulate(index, drive, memory) {
  const race = new Race(index)
  if (memory) train(race, memory)
  let input
  for (let tick = 0; !race.player.finish; tick++) {
    if (tick * STEP > 180) throw Error('Kein Zieleinlauf auf ' + race.track.name)
    input = drive(race, tick, input)
    race.step(STEP, input)
    if (memory && tick + 1 === Math.round(20 / STEP)) {
      race.meanAt20 = race.enemies.reduce((sum, e) => sum + e.s, 0) / race.enemies.length
    }
  }
  if (memory) learn(race, memory)
  return race
}

if (process.argv.includes('--training')) {
  const memory = readLearning()
  console.log('Strecke;Lauf;Mittlerer Fortschritt der 13 Gegner nach 20 s (m);Spielerplatz')
  for (const [index, track] of tracks.entries()) {
    for (let lap = 1; lap <= 6; lap++) {
      const race = simulate(index, profiles.at(-1)[1], memory)
      console.log([track.name, lap, race.meanAt20.toFixed(2).replace('.', ','), race.position].join(';'))
    }
  }
} else {
  console.log('Strecke;Fahrweise;Platz;Zeit (s);Treffer;Turbofelder;Streckenziel erreicht')
  for (const [index, track] of tracks.entries()) {
    for (const [name, drive] of profiles) {
      const race = simulate(index, drive)
      const time = race.player.finish.toFixed(3).replace('.', ',')
      console.log(
        [
          track.name,
          name,
          race.position,
          time,
          race.hits,
          race.pads,
          objectiveMet(race) ? 'ja' : 'nein'
        ].join(';')
      )
    }
  }
}
