import { sides } from './squads.js'
import { Race, STEP, lanes } from '../src/race.js'
import { drive } from '../src/ai.js'
import { arsenal, fight } from './rockets.js'

// One versioned row holds the whole AI field. No pilot key hashes to this id.
// The row is inserted inside the start transaction, never in a waiting room.
export const packId = '~field'
const roster = [1, 4, 7, 2, 9, 11, 5]
function stateFor(r) {
  const { s, x, v, vx, roll, boost, drifting, driftTime, impact, finish, shield } = r
  return {
    player: { s, x, v, vx, roll, boost, drifting, driftTime, impact, finish, shield },
    arsenal: r.arsenal
  }
}
function simulate(room, pack, people, now, end, armed) {
  const race = new Race(room.track)
  race.skill = 'sport'
  if (armed) race.combat = {}
  const saved = pack.sim && JSON.parse(pack.sim)
  const bots = roster.slice(0, pack.kit).map((index, i) => {
    const r = race.enemies[index]
    if (saved) {
      Object.assign(r, saved[i])
      r.followSpeed ??= Infinity
      r.next = race.layout[r.nextIndex]
    } else {
      r.id = 'ai-' + r.name
      r.s = 0
      r.x = (i % 2 ? 1 : -1) * (2 + i * 0.9)
      r.kit = i % 3
      r.pads = 0
      r.fireAt = 210 + i * 57
      if (armed) r.arsenal = arsenal()
    }
    return r
  })
  race.enemies = bots
  const humans = people
    .filter((p) => p.sim)
    .map((p) => {
      const state = JSON.parse(p.sim)
      return {
        id: p.id,
        tick: p.tick,
        player: { ...state.player, id: p.id },
        arsenal: state.arsenal,
        active: !p.finish && now - p.stamp < 1800
      }
    })
  race.field = [...bots, ...humans.filter((h) => h.active).map((h) => h.player)]
  const targets = bots.map((r) => ({
    id: r.id,
    player: r,
    arsenal: r.arsenal,
    active: !r.finish,
    tick: pack.tick
  }))
  const teams = room.listed === 8 ? sides([...people, ...bots]) : null
  if (teams) for (const pilot of race.field) pilot.team = teams.get(pilot.id)
  const foes = armed
    ? targets.map((t) =>
        [...humans, ...targets].filter((o) => o !== t && (!teams || teams.get(o.id) !== teams.get(t.id)))
      )
    : []
  const wall = Math.floor((now - room.start) * 0.12)
  for (let tick = pack.tick + 1; tick <= end; tick++) {
    race.time = tick / 120
    for (let i = 0; i < bots.length; i++) {
      const r = bots[i]
      if (r.finish) continue
      const pad = r.padTimer
      drive(race, r, r.personality, STEP, lanes)
      if (r.padTimer > pad) r.pads++
      targets[i].tick = tick
      if (r.finish) {
        r.finalTick = tick
        targets[i].active = false
      }
    }
    if (!armed) continue
    for (let i = 0; i < bots.length; i++) {
      const r = bots[i]
      if (r.finish) continue
      const c = r.arsenal
      let command = 0
      if (tick >= r.fireAt && tick >= c.ready && c.ammo) {
        command = 1024
        r.fireAt = tick + 30
      }
      if (tick >= c.recharge && tick % 6 === i % 6) {
        for (const other of foes[i]) {
          const threat = other.arsenal.shots.find(
            (q) => q.target === r.id && q.end >= tick && q.end - tick <= 60
          )
          if (!threat) continue
          if ((threat.start + r.personality) % 3 !== 0) command |= 2048
          else if (threat.end - tick > 42) {
            r.evadeUntil = race.time + 0.45
            r.evadeX = r.x
          }
          break
        }
      }
      const fired = c.fired
      fight({ player: r, arsenal: c, chassis: r.kit, pads: r.pads }, r.id, tick, wall, command, foes[i])
      if (c.fired > fired) r.fireAt = tick + 360 + Math.round(150 * (1 - r.style.risk))
    }
  }
  return bots
}
function serialize(bots) {
  return JSON.stringify(
    bots.map(({ observations, style, next, ...r }) => ({
      ...r,
      nextIndex: next?.s === undefined ? -1 : r.index - (next.s < r.s - 6 ? 1 : 0)
    }))
  )
}
export async function fillGrid(rows, room, now, armed, query, db) {
  const pack = rows.find((r) => r.id === packId)
  if (!pack) return rows
  const people = rows.filter((r) => r !== pack)
  // Bound catch-up work after connectivity gaps. A concurrent winner's
  // committed snapshot is authoritative for all readers, including retries.
  const clock = Math.max(0, Math.floor((now - room.start) * 0.12))
  // Reuse a committed grid between nearby heartbeats, even in rooms
  // with seven human clients. Each physics step is still 1/120 s.
  const end = pack.finish || clock - pack.tick < 10 ? pack.tick : Math.min(clock, pack.tick + 600)
  let bots =
    pack.sim && end === pack.tick ? JSON.parse(pack.sim) : simulate(room, pack, people, now, end, armed)
  if (end > pack.tick && !pack.finish) {
    const complete = bots.every((r) => r.finish) ? 1 : 0
    const write = query(
      'UPDATE racers SET sim=?,tick=?,stamp=?,finish=? WHERE room=? AND id=? AND tick=? AND finish=0',
      serialize(bots),
      end,
      now,
      complete,
      room.code,
      packId,
      pack.tick
    )
    const result = typeof db.drive === 'function' ? (await db.drive(write))[0] : await write.run()
    if (result.meta.changes) pack.tick = end
    else {
      const latest = await query(
        'SELECT sim,tick FROM racers WHERE room=? AND id=?',
        room.code,
        packId
      ).first()
      pack.tick = latest.tick
      bots = JSON.parse(latest.sim)
    }
  }
  for (const r of bots) {
    people.push({
      id: r.id,
      bot: true,
      kit: r.kit,
      tick: r.finalTick ?? pack.tick,
      stamp: now,
      finish: Math.round(1000 * r.finish),
      state: stateFor(r)
    })
  }
  return people
}
