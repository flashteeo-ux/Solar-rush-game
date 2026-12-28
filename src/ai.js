import { chargeSlide, releaseSlide, cancelSlide, burstSpeed } from './drift.js'
import { tracks } from './course.js'

export const rivalNames = [
  'Rook',
  'Vega',
  'Nyx',
  'Orion',
  'Echo',
  'Sable',
  'Kai',
  'Lux',
  'Frost',
  'Nova',
  'Kira',
  'Jett',
  'Apex'
]

// Each track has a table of lane rewards per encounter. The fourth value
// is an estimate of how much clean manual boost the player used on approach.
// Never reuse unbounded arrays or non-numeric weights from localStorage.
const clip = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export function readLearning(saved) {
  return tracks.map((track, i) => {
    const data = saved?.[i]
    if (
      !data ||
      data.seed !== track.seed ||
      !Array.isArray(data.rows) ||
      !Number.isSafeInteger(data.races) ||
      data.races < 1
    )
      return null
    const rows = data.rows
      .slice(0, Math.ceil(track.length / 60))
      .map((row) =>
        Array.from({ length: 4 }, (_, j) =>
          Number.isFinite(row?.[j]) ? clip(row[j], j === 3 ? 0 : -1) : 0
        )
      )
    return { seed: track.seed, races: Math.min(1000000, data.races), rows }
  })
}
export function train(game, learning) {
  if (game.solo || game.online || !game.enemies.length) return
  const memory = learning?.[game.variant]
  game.trainingLevel = Math.min(10, memory?.races || 0)
  game.policy = memory?.rows ?? []
}

export function learn(game, learning) {
  if (
    game.solo ||
    game.online ||
    !game.player.finish ||
    !game.enemies.length ||
    game.trained ||
    !learning
  )
    return
  game.trained = true
  const previous = learning[game.variant]
  // Update after the finish line so restarting a race is reproducible.
  // All pilots contribute. Scores are means per action, not sums, so a
  // congested lane is not automatically considered the fastest route.
  const rows = game.layout.map((row, j) => {
    const old = previous?.rows[j] ?? [0, 0, 0, 0]
    const sums = [0, 0, 0],
      samples = [0, 0, 0]
    for (const pilot of game.enemies) {
      const result = pilot.observations[j]
      if (!result) continue
      sums[result.lane] += result.reward
      samples[result.lane]++
    }
    const scores = sums.map((total, lane) =>
      samples[lane] ? old[lane] * 0.7 + (total / samples[lane]) * 0.3 : old[lane]
    )
    const approach = game.approaches[j]
    const clean = approach && !row.hit && (!row.pad || row.used)
    const technique = clean ? approach.boost / approach.frames : 0
    scores.push(old[3] * 0.8 + technique * 0.2)
    return scores.map((x) => Math.round(x * 1000) / 1000 || 0)
  })
  learning[game.variant] = {
    seed: game.track.seed,
    races: Math.min(1000000, (previous?.races ?? 0) + 1),
    rows
  }
}

// A pilot's preferred side, energy reserve and appetite for contested lines
// stay with the pilot even when eliminations change their array index.
const styles = [
  { name: 'patient', risk: 0.28, reserve: 44, side: -1 },
  { name: 'sprinter', risk: 0.78, reserve: 12, side: 1 },
  { name: 'technician', risk: 0.47, reserve: 29, side: 1 },
  { name: 'challenger', risk: 0.9, reserve: 21, side: -1 }
]

// Stagger the front row and leave the launch lane open for a clean start.
export function grid(pilot) {
  return rivalNames.map((name, i) => {
    const column = 1 + (i % 2)
    const row = Math.floor(i / 2)
    const x = [0, -6.5, 6.5][column]
    return {
      ...pilot(x, 6 + row * 10 + (column === 2 ? 2 : 0)),
      name,
      style: styles[i % styles.length],
      rethink: 0,
      drifting: false,
      driftCharge: 0,
      driftPower: 0,
      driftLane: -1,
      driftTime: 0,
      driftReady: 0,
      followSpeed: Infinity,
      holdBoost: false,
      passingId: null,
      apex: 0,
      exitUntil: 0,
      passDeadline: 0,
      personality: i,
      passUntil: 0,
      passLane: null,
      slingshotUntil: 0,
      skill: ((i * 5) % 13) / 12,
      energy: 65,
      index: 0,
      lane: column,
      observations: [],
      crossing: false
    }
  })
}

// Pick once on entering each segment. The learned policy rewards high
// exit speeds, clean pad pickups and low contact. Look ahead one row so
// that setting up for a tight opening can outweigh the nearest pickup.
function chooseLane(g, r, i, lanes, next, launch, elite) {
  const following = g.layout[r.index + 1]
  // Leave the launch pattern stable to discourage moving across a packed grid.
  const weights = r.index ? g.policy[r.index] : null
  const gap = next.s - r.s
  const rookie = g.skill === 'rookie'
  const curve = g.course(next.s + 12).dx - g.course(next.s - 12).dx
  let score = -Infinity
  for (let lane = 0; lane < 3; lane++) {
    if (next.walls.includes(lane)) continue
    const travel = Math.abs(lanes[lane] - r.x) / 6.75
    const pickup = next.pad && lane === next.lane
    let value = (pickup ? 0.15 + 0.52 * r.skill : 0) + 0.73 * (weights?.[lane] ?? 0)
    // Plan the exit for the following bend. A turbo strip or a single
    // safe lane still takes priority over clipping the apex.
    if (!launch) {
      value += (lane - 1) * clip(curve * 0.72, -0.13, 0.13)
      if (pickup) value += elite ? 0.39 : rookie ? -0.13 : 0.14 + 0.1 * r.style.risk
      else if (lane === 1 + r.style.side) value += 0.035
    }
    value -= travel * (gap < 117 ? 0.7 : 0.29)
    if (following && following.s - next.s < 210)
      value -= 0.15 * r.skill * Math.abs(lane - following.lane)
    for (const other of g.enemies) {
      if (other === r || other.s < r.s || other.s - r.s > 21 || other.lane !== lane) continue
      value -= 0.82 * (1 - (other.s - r.s) / 27)
    }
    // Different pilots explore different lines even on the same track.
    value += 0.16 * Math.sin(4 * i + 3.1 * lane + 0.17 * next.s + (r.index ? g.trainingLevel : 0))
    if (value > score) {
      r.lane = lane
      score = value
    }
  }
}

// Sample a fraction of a second ahead and commit to a passing line.
// A gap closing on either side vetoes a pass. Decisions run on a slower,
// staggered clock than steering, so the cost stays bounded in large fields.
function planPass(g, r, next, gap, lanes, elite) {
  const risk = r.style.risk
  const dodge = g.combat && r.evadeUntil > g.time
  const look = elite ? 0.52 : 0.34 + 0.1 * risk
  r.followSpeed = Infinity
  r.holdBoost = false
  let leader = null,
    nearest = Infinity
  for (const car of g.field) {
    if (car === r || car.cloak || car.finish) continue
    const ds = car.s - r.s
    if (ds <= 0 || ds > 54 || ds >= nearest) continue
    const lateral = car.x - r.x
    if (Math.abs(lateral) > 4.8 && Math.abs(lateral + (car.vx - r.vx) * 0.18) > 4.4) continue
    nearest = ds
    leader = car
  }
  // Stay alongside until the rear of the ship clears the opponent. A
  // required gate or a new obstruction takes precedence over finishing a pass.
  const alongside =
    r.passingId === null
      ? null
      : g.field.find((car) => (car.personality ?? car.id ?? -1) === r.passingId)
  if (
    !dodge &&
    alongside &&
    !alongside.cloak &&
    !alongside.finish &&
    g.time < r.passDeadline &&
    r.s - alongside.s < 10 &&
    alongside.s - r.s < 22 &&
    (gap > 105 || !next?.walls.includes(r.passLane)) &&
    (!leader || nearest > 16)
  ) {
    r.passUntil = g.time + 0.14
    return
  }
  r.passingId = null
  if (leader) {
    const speedDiff = r.v - leader.v
    const free = nearest - Math.max(0, speedDiff) * look
    r.holdBoost = free < 15 + 5 * (1 - risk)
    if (free < 10 && speedDiff > 0) r.followSpeed = Math.max(38, leader.v - (10 - free) * 0.65)
    if (!dodge && (speedDiff < -1 || free > 15 + 6 * risk)) return
  } else if (!dodge) return
  if (!dodge && (r.index === 0 || gap < 109 || r.impact)) return
  if (dodge && next?.walls.length && gap < 42) return
  let best = -Infinity,
    target = null
  for (let l = 0; l < 3; l++) {
    const x = lanes[l],
      dx = x - r.x
    if (Math.abs(dx) < 3.5 || Math.abs(dx) > 10.2) continue
    if (dodge && Math.abs(x - r.evadeX) < 4) continue
    // Leave enough road to return to the open lane before a wall.
    const returnTime = 0.45 + 0.32 * Math.abs(l - r.lane)
    if (next?.walls.includes(l) && gap < Math.max(110, r.v * returnTime + 18)) continue
    let space = 38
    for (const car of g.field) {
      if (car === r || car.cloak || car.finish) continue
      const ds = car.s - r.s
      if (Math.abs(ds) > 65) continue
      const dsThen = ds + (car.v - r.v) * look
      if (Math.abs(car.x + car.vx * look * 0.5 - x) < 5.35) {
        // A fast car can cross the entire gap between the two samples.
        space = ds * dsThen <= 0 ? 0 : Math.min(space, Math.abs(dsThen), Math.abs(ds))
      }
      const mid = (x + r.x) * 0.5
      if (
        car !== leader &&
        Math.abs(car.x + car.vx * look * 0.25 - mid) < 4.85 &&
        Math.abs((ds + dsThen) * 0.5) < 7
      )
        space = 0
    }
    if (space < 12 - 4 * risk) continue
    const evade = dodge && Number.isFinite(r.evadeX) ? Math.abs(x - r.evadeX) : 0
    const score = evade + space - 3 * Math.abs(l - r.lane) + r.style.side * Math.sign(dx)
    if (score > best) {
      target = l
      best = score
    }
  }
  if (target === null) return
  r.followSpeed = Infinity
  r.holdBoost = false
  r.passAlly = r.team !== undefined && r.team === leader?.team
  r.passLane = target
  r.passingId = dodge ? null : (leader.personality ?? leader.id ?? -1)
  r.passDeadline = g.time + 1.12 + risk * 0.35
  r.passUntil = g.time + (dodge ? 0.43 : 0.39 + 0.1 * risk)
  if (dodge) r.evadeUntil = 0
  if (!dodge && r.energy > r.style.reserve && gap > 136) r.slingshotUntil = g.time + 0.64
}

// Charge only on an actual lane change. Recheck the projected passing lane
// before spending the charge, because the original gap may already be gone.
function tacticalSlide(g, r, line, target, next, gap, passing, dt, lanes) {
  const error = target - r.x
  const blocked =
    r.holdBoost ||
    r.impact ||
    r.evadeUntil > g.time ||
    (next?.walls.length &&
      gap < Math.max(60, r.v * 0.8) &&
      next.walls.some((l) => l === line || Math.abs(lanes[l] - r.x) < 3.65))
  if (blocked) {
    if (r.drifting || r.driftTime) cancelSlide(r)
    return
  }
  if (r.driftTime > 0) return
  if (!r.drifting) {
    if (
      (r.team !== undefined && !passing) ||
      r.index === 0 ||
      r.v < 65 ||
      g.flux ||
      r.driftReady > g.time ||
      Math.abs(error) < 4.3 ||
      gap < 90 ||
      r.immune ||
      (passing && (r.passingId === null || r.passAlly))
    )
      return
    if (
      !passing &&
      !g.field.some(
        (o) =>
          o !== r &&
          (r.team === undefined || r.team !== o.team) &&
          !o.finish &&
          !o.cloak &&
          o.s > r.s &&
          o.s - r.s < 32 &&
          Math.abs(o.x - target) > 4.8
      )
    )
      return
    r.driftLane = line
    r.drifting = true
  }
  if (
    line !== r.driftLane ||
    Math.abs(r.x) > 8.15 ||
    g.track.stunts?.some((a) => a.type !== 'loop' && r.s > a.s && r.s < a.s + a.length)
  ) {
    cancelSlide(r)
    return
  }
  if (Math.abs(error) > 1.1 + r.style.risk * 0.65 && error * r.vx >= 0) {
    if (Math.abs(r.vx) > 1) chargeSlide(r, dt)
    return
  }
  r.drifting = false
  r.driftReady = g.time + 2.6 - r.style.risk
  // Reject a faster car crossing in from behind as well as a slower leader.
  for (const o of g.field) {
    if (o === r || o.finish || o.cloak) continue
    const ds = o.s - r.s
    if (Math.abs(ds) > 50) continue
    const future = ds + (o.v - r.v) * 0.45 - 4
    if (
      Math.min(ds, future) < 12 &&
      Math.max(ds, future) > -7 &&
      Math.abs(o.x + 0.22 * o.vx - target) < 4.9
    ) {
      cancelSlide(r)
      return
    }
  }
  releaseSlide(r)
}
export function drive(g, r, i, dt, lanes) {
  if (r.finish) {
    r.s += r.v * dt
    return
  }
  // In Sport rocket races the two strongest drivers set the pace.
  i = r.personality ?? i
  const rookie = g.skill === 'rookie',
    elite = g.skill === 'elite' || (!rookie && !!g.combat && r.skill >= 11 / 12)
  const launch = r.s < 1100 && !elite && !rookie && !g.combat
  const next = g.layout[r.index]
  const gap = next ? next.s - r.s : Infinity
  // Remember actual passes, not just proximity. Challengers keep the
  // boost for a counterattack and technicians wait for a safe exit.
  const lead = r.s - g.player.s
  if (lead > 3) r.wasAhead = true
  if (r.wasAhead && lead < -3) {
    r.wasAhead = false
    r.duels = (r.duels || 0) + 1
    r.counterUntil = g.time + 1 + r.style.risk * 2
  }
  if (
    (elite || g.rule === 'storm' || g.rule === 'squad' || g.rule === 'royale' || g.rule === 'extreme') &&
    r.counterUntil > g.time &&
    lead < 0 &&
    lead > -40 &&
    gap > 145 - 65 * r.style.risk &&
    !r.holdBoost &&
    r.energy > r.style.reserve &&
    Math.abs(g.player.x - r.x) > 3
  ) {
    r.slingshotUntil = g.time + 0.4 + 0.55 * r.style.risk
    r.counterUntil = 0
  }
  // A rival commits to one tactical move, then must wait the same 18 s.
  if (
    g.rule === 'storm' ||
    g.rule === 'boss' ||
    g.rule === 'rush' ||
    g.rule === 'extreme' ||
    g.rule === 'royale' ||
    g.rule === 'squad'
  ) {
    if (r.phase > 0) r.phase--
    if (g.time >= (r.skillReady ?? 4 + i * 0.31)) {
      const rival = r.boss || r === g.extra?.rival || r.duels >= 2
      const duel = rival && g.player.s >= r.s - 5 && g.player.s - r.s < 26
      const danger = gap < 26 && gap > 4 && next.walls.some((j) => Math.abs(r.x - lanes[j]) < 3.9)
      let used = true
      if (danger && r.style.risk < 0.7) r.phase = 480
      else if ((duel || (r.style.risk > 0.7 && gap > 140 && r.energy < 35)) && !r.holdBoost)
        r.padTimer = 2.8
      else if (r.energy < 10) r.energy += 45
      else used = false
      if (used) r.skillReady = g.time + 18
    }
  }
  if (next && r.next !== next) {
    r.next = next
    r.crossing = false
    r.contact = false
    chooseLane(g, r, i, lanes, next, launch, elite)
  }
  if (
    !launch &&
    ((g.time >= r.rethink && g.time >= r.passUntil) ||
      (g.combat && r.evadeUntil > g.time && g.time >= r.rethink))
  ) {
    r.rethink = g.time + (elite ? 0.076 : rookie ? 0.18 : 0.115) + (i % 5) * 0.008
    const wasWaiting = r.holdBoost
    planPass(g, r, next, gap, lanes, elite)
    if (wasWaiting && !r.holdBoost && r.energy > r.style.reserve && r.index > 0)
      r.exitUntil = g.time + 0.5
    const preview = clip(r.v * 0.52, 20, 60)
    r.apex = clip((g.course(r.s + preview).dx - g.course(r.s).dx) * 4, -1.1, 1.1)
  }
  const passing =
    g.time < r.passUntil &&
    (gap > Math.max(75, r.v * (0.44 + 0.25 * Math.abs(r.passLane - r.lane))) || !next?.walls.length)
  const line = passing ? r.passLane : r.lane
  let target = lanes[line] + (elite ? 0.22 : rookie ? 0.75 : 0.46) * Math.sin(0.015 * r.s + i * 2)
  // In the crowded start formation, leave room in the two launch
  // channels and delay the first slingshot until the pack opens up.
  if (launch && r.index > 0 && (gap > 117 || !next?.walls.length)) {
    for (const other of g.field) {
      const ds = other.s - r.s
      if (
        other === r ||
        other.cloak ||
        other.finish ||
        ds < 0 ||
        ds > 20 ||
        Math.abs(other.x - target) > 4.9
      )
        continue
      target = clip(other.x + (other.x > 0 ? -5.8 : 5.8), -7, 7)
      break
    }
  }
  // Aim for the inside shoulder, then open the steering toward the
  // following exit. Keep the final approach centred on the pad or gate.
  if (!launch && !passing && next && gap > 35) {
    target += r.apex * clip((gap - 35) / 55)
  }
  if (g.flux) target = g.flux.line(g, r, next) ?? target
  const limit = rookie ? 13 + 3 * r.skill : elite ? 20 + 1.8 * r.skill : 17 + 3 * r.skill
  // Leave the opening rocket exchange clear of aggressive drift passes.
  if (!launch && r.s >= 550 && (r.drifting || r.driftTime || Math.abs(target - r.x) >= 4.3))
    tacticalSlide(g, r, line, target, next, gap, passing, dt, lanes)
  const burst = r.driftTime > 0
  if (burst) r.driftTime = Math.max(0, r.driftTime - dt)
  const lateral = r.drifting ? limit * 1.26 : limit
  r.vx +=
    (clip((target - r.x) * 4.6, -lateral, lateral) - r.vx) *
    dt *
    (7 + 2 * r.skill) *
    (r.drifting ? 0.82 : 1)
  if (next?.pad && gap <= 9 && !r.crossing && Math.abs(r.x - lanes[next.lane]) < 2.85) {
    r.crossing = true
    r.padTimer = Math.max(r.padTimer, 0.86)
    r.energy = clip(r.energy + 30, 0, 100)
  }
  const lesson = g.policy[r.index]?.[3] ?? 0
  const urgency = 0.1 + 0.22 * r.skill + 0.03 * g.difficulty + 0.33 * lesson
  const urge = r.s > 280 && ((r.s + 137 * i) % (505 + 21 * i)) / (505 + 21 * i) < urgency
  // Apex studies the player's clean boost windows. Commit energy on
  // straights, keeping a reserve for a pass rather than rubber-banding.
  const attack =
    r.boss && (lesson > 0.25 || r.energy >= 58 || (gap > 85 && g.player.s - r.s > -8 && r.energy > 14))
  // Spend surplus before a refill or when exiting a clear gate. Keep
  // a reserve for the next pass.
  const surge =
    !rookie &&
    !launch &&
    r.index > 0 &&
    r.energy > r.style.reserve + 14 &&
    (g.time < r.exitUntil ||
      (gap > 115 && r.energy > 58) ||
      (next?.pad && next.lane === r.lane && gap > 28 && gap < 90 && r.energy > 63))
  const push =
    !burst &&
    !(r.drifting && r.driftCharge > 0) &&
    (surge ||
      urge ||
      attack ||
      g.time < r.slingshotUntil ||
      (elite && r.s > 185 && (r.energy > 34 || (gap > 45 && gap < 105 && r.energy > 15))) ||
      g.track.length - r.s < 120 + 2.5 * r.energy) &&
    !r.impact &&
    !r.holdBoost &&
    r.padTimer <= 0 &&
    r.energy > (r.boost ? 0.02 : 5)
  r.energy = clip(r.energy + dt * (push ? -30 : r.drifting && Math.abs(r.vx) > 1 ? 23 : 3), 0, 100)
  r.boost = (burst || r.padTimer > 0 || push) && !r.impact
  const top = rookie
    ? 64 + 12 * r.skill + g.difficulty
    : elite
      ? 85 + 4 * r.skill
      : r.boss
        ? 87 + 0.1 * g.trainingLevel
        : 78 + 8 * r.skill + g.difficulty + 2 * Math.sin(0.009 * r.s + i * 4)
  const turbo = rookie ? 104 + 10 * r.skill : elite ? 124 + 2 * r.skill : launch || r.boss ? 129 : 124
  const response = r.boost ? 3.75 : r.v > top ? 1.65 : 1.22
  const desired = Math.min(burst ? burstSpeed(r, turbo) : r.boost ? turbo : top, r.followSpeed)
  r.v += (desired - r.v) * dt * (r.followSpeed < r.v ? 3.5 : response)
  g.move(r, dt)
  if (r.drifting) r.roll += dt * clip(-r.vx * 0.13, -1.5, 1.5)
  r.x = clip(r.x, -8.4, 8.4)
  if (!next) return
  if (
    !r.phase &&
    r.immune <= 0 &&
    Math.abs(next.s - r.s) < 3.7 &&
    next.walls.some((lane) => lane !== next.hitLane && Math.abs(r.x - lanes[lane]) < 3.65)
  ) {
    cancelSlide(r)
    r.v *= 0.4
    r.boost = false
    r.impact = 0.38
    r.immune = 1
  }
  if (next.s - r.s < -6) {
    const reward = r.impact
      ? -1
      : clip((r.v - 87) / 55 - (r.contact ? 0.33 : 0) + (r.crossing ? 0.56 : next.pad ? -0.2 : 0), -1, 1)
    const actualLane = r.x < -3.375 ? 0 : r.x > 3.375 ? 2 : 1
    r.observations[r.index++] = { lane: actualLane, reward }
  }
}
