import { modules } from '../src/modules.js'
import { packId, fillGrid } from './bots.js'
import { packMarks, restoreMarks } from '../src/netstate.js'
import { layoutFor } from '../src/race.js'
import { arsenal, opponents, fight } from './rockets.js'
// rooms.listed: 0 private, 1 open, 2 quick duel, 3 private rockets, 4 open rockets.
const armedRoom = (room) => room.listed === 3 || room.listed === 4
import { models } from '../src/airframes.js'
import { Race, STEP } from '../src/race.js'
import { tracks, makeCourse } from '../src/course.js'
import { decode } from '../src/protocol.js'

function check(ok, message = 'Ungültige Anfrage.', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
const week = 7 * 86400000
// 1970-01-01 was a Thursday. The UTC week starts on Monday.
const monday = (stamp) => Math.floor((stamp + 3 * 86400000) / week) * week - 3 * 86400000
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => alphabet[b % 32]).join('')
}
async function pilot(key, db) {
  check(typeof key === 'string' && /^[0-9a-f]{64}$/.test(key))
  if (db.localId) return db.localId(key)
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
  return Array.from(bytes.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
}

// Only immutable geometry is shared. Race owns its mutable encounter flags.
const courses = new Map()
function geometry(track) {
  if (!courses.has(track)) {
    const layout = layoutFor(track)
    for (const e of layout) Object.freeze(e.walls)
    courses.set(track, { course: makeCourse(track), layout })
  }
  return courses.get(track)
}

// Only the server creates and advances simulation snapshots. The high-water mark
// makes resending a lost packet safe. No times, coordinates or stats are trusted.
function advance(room, me, b, now, others) {
  const armed = armedRoom(room)
  check(room.start > 0 && now >= room.start, 'Start abwarten.', 409)
  check(Number.isInteger(b.from) && b.from >= 0 && b.from <= me.tick)
  check(Array.isArray(b.inputs) && b.inputs.length > 0 && b.inputs.length <= 600)
  const start = me.tick - b.from
  if (start >= b.inputs.length || me.finish) return null
  const wallTicks = Math.floor((now - room.start) * 0.12)
  check(wallTicks - me.tick <= 1200, 'Verbindung zu lange unterbrochen.', 410)
  // Commands ahead of the server clock stay in the client queue.
  const stop = Math.min(b.inputs.length, wallTicks - b.from)
  if (stop <= start) return null
  const g = new Race(room.track, undefined, true, geometry(room.track))
  g.chassis = me.kit
  if (me.sim) {
    const prev = me.state ?? JSON.parse(me.sim)
    Object.assign(g, prev)
    if (prev.marks) restoreMarks(g.layout, prev.marks)
  }
  if (!me.tick && Number.isInteger(b.airframe) && b.airframe >= 0 && b.airframe < models.length)
    g.player.airframe = b.airframe
  if (armed) g.arsenal ??= arsenal()
  // Only consider incoming shots that can enter the aim window this packet.
  const threats = others?.filter((r) =>
    r.arsenal.shots.some((q) => q.target === me.id && q.end > me.tick && q.end - 42 <= b.from + stop)
  )
  let tick = me.tick
  for (let i = start; i < stop && !g.player.finish; i++) {
    const n = b.inputs[i]
    check(
      Number.isInteger(n) &&
        n >= 0 &&
        n < modules.length * 4096 &&
        (armed || !(n & 3072)) &&
        (n & 255) <= 200
    )
    g.step(STEP, decode(n))
    tick++
    if (armed && !g.player.finish) fight(g, me.id, tick, wallTicks, n, others, threats)
  }
  const { player, energy, hits, pads, split, splitTimes, time, layout, maxSpeed } = g
  const state = {
    arsenal: g.arsenal,
    player,
    energy,
    hits,
    pads,
    split,
    splitTimes,
    time,
    marks: packMarks(layout),
    maxSpeed
  }
  return { tick, finish: Math.round(1000 * player.finish), sim: JSON.stringify(state), state }
}

export async function raceApi(db, b, now = Date.now()) {
  check(b && typeof b === 'object')
  const { op, track, kit } = b
  let code = b.code
  const id = await pilot(b.key, db)
  const query = (sql, ...values) => db.prepare(sql).bind(...values)
  const many = async (...args) => (await query(...args).all()).results
  const one = (...args) => query(...args).first()
  if (op === 'week') {
    const since = monday(now)
    const rows = await many(
      `
      WITH times AS (
        SELECT id, RANK() OVER (PARTITION BY track ORDER BY ms) AS place
        FROM weekly_best WHERE monday=?
      ), totals AS (
        SELECT id,COUNT(*) AS courses,
          SUM(CASE place WHEN 1 THEN 100 WHEN 2 THEN 80 WHEN 3 THEN 60
          WHEN 4 THEN 50 WHEN 5 THEN 40 WHEN 6 THEN 32 WHEN 7 THEN 25
          WHEN 8 THEN 20 WHEN 9 THEN 15 WHEN 10 THEN 10 ELSE 5 END) AS points
        FROM times GROUP BY id
      ), ranked AS (
        SELECT *,RANK() OVER(ORDER BY points DESC) AS rank,
          ROW_NUMBER() OVER(ORDER BY points DESC,id) AS slot FROM totals
      )
      SELECT id,rank,points,courses FROM ranked WHERE slot<=50 OR id=? ORDER BY slot`,
      since,
      id
    )
    return {
      id,
      since,
      until: since + week,
      rows: rows.slice(0, 50),
      personal: rows.find((r) => r.id === id) ?? null
    }
  }
  if (['board', 'create', 'trial', 'quick'].includes(op))
    check(Number.isInteger(track) && !!tracks[track])
  if (op === 'board') {
    const scores = await many(
      'SELECT id,ms,kit FROM scores WHERE track=? ORDER BY ms,recorded,id LIMIT 50',
      track
    )
    const rooms = await many(
      'SELECT code,track,listed=4 AS rockets,count(*) as size FROM rooms JOIN racers ON room=code WHERE listed IN (1,4) AND start=0 AND expires>? AND stamp>? GROUP BY code HAVING size<8 AND MAX(id=host)=1 ORDER BY expires DESC LIMIT 12',
      now,
      now - 20000
    )
    const personal = await one(
      'SELECT ms,1+(SELECT count(*) FROM scores WHERE track=? AND ms<a.ms) AS rank FROM scores a WHERE track=? AND id=?',
      track,
      track,
      id
    )
    return { id, scores, rooms, personal }
  }
  if (['create', 'trial', 'join', 'quick'].includes(op)) check([0, 1, 2].includes(kit))
  if (op === 'create' || op === 'trial') {
    const rockets = op === 'create' && b.rockets === true
    const series = op === 'create' && b.series === true && !b.listed
    const active = await one('SELECT COUNT(*) n FROM rooms WHERE host=? AND expires>?', id, now)
    check(active.n < 6, 'Bitte warte kurz vor dem nächsten Raum.', 429)
    const c = randomCode()
    const start = op === 'trial' ? now + 5000 : 0
    await db.batch([
      query('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires<=? LIMIT 32)', now),
      query(
        'INSERT INTO rooms VALUES(?,?,?,?,?,?)',
        c,
        id,
        track,
        (rockets ? 3 : 0) + Number(!start && !!b.listed),
        start,
        now + 300000
      ),
      query('INSERT INTO racers(room,id,kit,stamp) VALUES(?,?,?,?)', c, id, kit, now),
      ...(series ? [query('INSERT INTO race_series(room,leg) VALUES(?,1)', c)] : [])
    ])
    return {
      id,
      rockets,
      leg: series ? 1 : undefined,
      code: c,
      track,
      start,
      host: true,
      now,
      players: [{ id, kit, tick: 0, finish: 0 }]
    }
  }
  if (op === 'quick') {
    // D1 batches run as a single SQLite transaction. Only one pending room
    // per course can exist. The second distinct pilot starts both clocks.
    const ticket = randomCode()
    const pair = await db.batch([
      query('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires<=? LIMIT 32)', now),
      query(
        `DELETE FROM rooms WHERE listed=2 AND start=0 AND
        (host=? OR (track=? AND (expires<=? OR NOT EXISTS(
          SELECT 1 FROM racers WHERE room=code AND stamp>=?))))`,
        id,
        track,
        now,
        now - 12000
      ),
      query(`INSERT OR IGNORE INTO rooms VALUES(?,?,?,2,0,?)`, ticket, id, track, now + 300000),
      query(
        `INSERT OR IGNORE INTO racers(room,id,kit,stamp)
        SELECT code,?,?,? FROM rooms WHERE listed=2 AND track=? AND start=0`,
        id,
        kit,
        now,
        track
      ),
      query(
        `UPDATE rooms SET start=?,expires=? WHERE listed=2 AND track=? AND start=0
        AND (SELECT COUNT(*) FROM racers WHERE room=code)=2`,
        now + 5000,
        now + 250000,
        track
      )
    ])
    check(pair[3].meta.changes === 1, 'Suche neu starten.', 409)
    // If we created a new waiting room, its ticket identifies it even
    // when another request has already paired it by the time we read.
    if (pair[2].meta.changes === 1) code = ticket
    else
      code = (
        await one(
          `SELECT room FROM racers JOIN rooms ON code=room
      WHERE listed=2 AND track=? AND id=? AND start=? ORDER BY room LIMIT 1`,
          track,
          id,
          now + 5000
        )
      )?.room
    check(code, 'Suche neu starten.', 409)
  }
  check(typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code), 'Bitte gib den sechsstelligen Code ein.')
  // One consistent room read per drive, including all targets. If a
  // concurrent retry wins the conditional write, re-read the committed state.
  let grid
  if (op === 'drive')
    grid = await many(
      `SELECT code,host,listed,track,start,id,kit,stamp,tick,finish,sim
    FROM rooms JOIN racers ON code=room WHERE code=? AND expires>? ORDER BY id`,
      code,
      now
    )
  const room = grid?.[0] ?? (await one('SELECT * FROM rooms WHERE code=? AND expires>?', code, now))
  check(room, 'Raum geschlossen oder abgelaufen.', 404)
  const host = room.host === id
  const series =
    op === 'drive' || (op === 'sync' && room.start)
      ? null
      : await one('SELECT leg,totals FROM race_series WHERE room=?', code)
  if (['vote', 'round', 'again'].includes(op)) {
    const read = () =>
      many(
        "SELECT id,kit,finish,json_extract(sim,'$.vote') vote,json_extract(sim,'$.again') next FROM racers WHERE room=? AND id<>?",
        code,
        packId
      )
    let rows = await read()
    const me = rows.find((r) => r.id === id)
    check(room.start && me?.finish, 'Erst ins Ziel fahren.', 403)
    const leader = rows.find((r) => r.id === room.host)
    check(leader, 'Kein Gastgeber mehr im Raum.', 409)
    if (leader.next) return { next: leader.next }
    if (op === 'vote') {
      check(Number.isInteger(track) && !!tracks[track])
      await query(
        "UPDATE racers SET sim=json_set(coalesce(sim,'{}'),'$.vote',?) WHERE room=? AND id=? AND NOT EXISTS(SELECT 1 FROM racers WHERE room=? AND id=? AND json_extract(sim,'$.again') IS NOT NULL)",
        track,
        code,
        id,
        code,
        room.host
      ).run()
      rows = await read()
    }
    const votes = new Map()
    for (const r of rows) if (r.vote != null) votes.set(r.vote, (votes.get(r.vote) || 0) + 1)
    const ballot = [...votes].sort((a, b) => b[1] - a[1] || a[0] - b[0])
    const totals = JSON.parse(series?.totals || '{}')
    if (series) {
      const eligible = rows.filter((r) => r.finish)
      for (const r of eligible) {
        const place = eligible.filter((other) => other.finish < r.finish).length
        totals[r.id] = (totals[r.id] || 0) + [10, 8, 6, 5, 4, 3, 2, 1][place]
      }
    }
    const standings = series
      ? Object.entries(totals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      : undefined
    if (op !== 'again')
      return { standings, leg: series?.leg, ballot, next: rows.find((r) => r.id === room.host).next }
    check(host, 'Nur der Gastgeber kann die Revanche eröffnen.', 403)
    if (series) {
      check(series.leg < 3, 'Turnier beendet.', 409)
      check(
        !(await one(
          'SELECT 1 AS live FROM racers WHERE room=? AND id<>? AND finish=0 AND stamp>?',
          code,
          packId,
          now - 10000
        )),
        'Es sind noch Piloten unterwegs.',
        409
      )
    }
    const next = randomCode()
    // Lock the ballot and create the successor in one transaction. A repeated
    // request returns the winning code, even if the first response was lost.
    await db.batch([
      query(
        "UPDATE racers SET sim=json_set(coalesce(sim,'{}'),'$.again',?) WHERE room=? AND id=? AND json_extract(sim,'$.again') IS NULL",
        next,
        code,
        id
      ),
      query(
        `INSERT INTO rooms SELECT ?,?,coalesce((SELECT json_extract(sim,'$.vote') AS v FROM racers WHERE room=? AND v IS NOT NULL GROUP BY v ORDER BY count(*) DESC,v LIMIT 1),?),?,0,? FROM racers WHERE room=? AND id=? AND json_extract(sim,'$.again')=?`,
        next,
        id,
        code,
        room.track,
        armedRoom(room) ? 3 : 0,
        now + 300000,
        code,
        id,
        next
      ),
      query(
        "INSERT INTO racers(room,id,kit,stamp) SELECT ?,id,kit,? FROM racers WHERE room=? AND id=? AND json_extract(sim,'$.again')=?",
        next,
        now,
        code,
        id,
        next
      ),
      ...(series
        ? [
            query(
              "INSERT INTO race_series(room,leg,totals) SELECT ?,?,? FROM racers WHERE room=? AND id=? AND json_extract(sim,'$.again')=?",
              next,
              series.leg + 1,
              JSON.stringify(totals),
              code,
              id,
              next
            )
          ]
        : [])
    ])
    return { next: (await read()).find((r) => r.id === id).next }
  }
  if (op === 'join') {
    check(room.listed !== 2, 'Dieses Duell ist für die Schnellsuche reserviert.', 409)
    const [, inserted] = await db.batch([
      query(
        'DELETE FROM racers WHERE room=? AND stamp<? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND start=0 AND host<>racers.id)',
        code,
        now - 20000,
        code
      ),
      query(
        `INSERT OR IGNORE INTO racers(room,id,kit,stamp)
      SELECT code,?,?,? FROM rooms WHERE code=? AND start=0
      AND EXISTS(SELECT 1 FROM racers WHERE room=code AND id=host AND stamp>=?) AND (SELECT count(*) FROM racers WHERE room=?)<8`,
        id,
        kit,
        now,
        code,
        now - 20000,
        code
      )
    ])
    check(inserted.meta.changes === 1, 'Raum voll, schon gestartet oder du bist bereits dabei.', 409)
  } else if (op === 'leave') {
    if (host && !room.start) await query('DELETE FROM rooms WHERE code=? AND start=0', code).run()
    else await query('DELETE FROM racers WHERE room=? AND id=? AND finish=0', code, id).run()
    return { left: true }
  } else if (op === 'go') {
    check(host && !room.start && room.listed !== 2, 'Nur der Gastgeber kann starten.')
    const next = now + 5000
    const fill = b.fill !== false
    const updated = await db.batch([
      query(
        'DELETE FROM racers WHERE room=? AND stamp<? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND start=0)',
        code,
        now - 20000,
        code
      ),
      query(
        'UPDATE rooms SET start=?,expires=? WHERE code=? AND start=0 AND (SELECT count(*) FROM racers WHERE room=?)>=? AND EXISTS(SELECT 1 FROM racers WHERE room=? AND id=?)',
        next,
        now + 250000,
        code,
        code,
        fill ? 1 : 2,
        code,
        id
      ),
      ...(fill
        ? [
            query(
              `INSERT OR IGNORE INTO racers(room,id,kit,stamp)
        SELECT code,?,8-(SELECT count(*) FROM racers WHERE room=code),? FROM rooms
        WHERE code=? AND start=? AND host=? AND (SELECT count(*) FROM racers WHERE room=code)<8`,
              packId,
              now,
              code,
              next,
              id
            )
          ]
        : [])
    ])
    check(updated[1].meta.changes === 1, 'Mindestens zwei aktive Piloten erforderlich.', 409)
    room.start = next
  } else if (op === 'drive') {
    const me = grid.find((r) => r.id === id)
    check(me, 'Du bist nicht mehr im Rennen.', 403)
    if (room.start && now >= room.start && grid.some((r) => r.id === packId))
      grid = await fillGrid(grid, room, now, armedRoom(room), query, db)
    const others = armedRoom(room) ? opponents(grid, id, now) : null
    const change = advance(room, me, b, now, others)
    if (change) {
      const { tick, finish, sim } = change
      const batch = [
        query(
          'UPDATE racers SET stamp=?,tick=?,sim=?,finish=? WHERE room=? AND id=? AND tick=? AND finish=0',
          now,
          tick,
          sim,
          finish,
          code,
          id,
          me.tick
        )
      ]
      if (finish && !armedRoom(room))
        batch.push(
          query(
            `INSERT INTO scores(track,id,ms,kit,recorded)
        SELECT ?,id,finish,kit,? FROM racers WHERE room=? AND id=? AND finish>0
        ON CONFLICT(track,id) DO UPDATE SET ms=excluded.ms,kit=excluded.kit,recorded=excluded.recorded
        WHERE excluded.ms < scores.ms`,
            room.track,
            now,
            code,
            id
          )
        )
      if (finish && !armedRoom(room))
        batch.push(
          query(
            `
        INSERT INTO weekly_best(monday,track,id,ms)
        SELECT ?,?,id,finish FROM racers WHERE room=? AND id=? AND finish>0 AND stamp=?
        ON CONFLICT(monday,track,id) DO UPDATE SET ms=excluded.ms
        WHERE excluded.ms < weekly_best.ms`,
            monday(now),
            room.track,
            code,
            id,
            now
          )
        )
      const updated = !armedRoom(room)
        ? await db.batch(batch)
        : typeof db.drive === 'function'
          ? await db.drive(batch[0])
          : [await batch[0].run()]
      if (updated[0].meta.changes === 1) Object.assign(me, change, { stamp: now })
      else grid = null
    }
  } else {
    check(op === 'sync' || op === 'quick')
    if (!room.start) await query('UPDATE racers SET stamp=? WHERE room=? AND id=?', now, code, id).run()
  }
  let rows =
    grid ??
    (await many('SELECT id,kit,stamp,tick,finish,sim FROM racers WHERE room=? ORDER BY id', code))
  check(
    rows.some((r) => r.id === id),
    'Du bist nicht mehr im Raum.',
    403
  )
  const rockets = armedRoom(room)
  if (room.start && rows.some((r) => r.id === packId))
    rows = await fillGrid(rows, room, now, rockets, query, db)
  const lean = b.compact === 2
  const compact = rockets && (lean || b.compact === 1)
  let snapshot
  const clock = Math.max(0, (now - room.start) * 0.12)
  const players = rows
    .filter((r) => room.start || r.stamp >= now - 20000)
    .map((row) => {
      const { kit, stamp, tick, finish, sim } = row
      const state = row.state ?? (sim ? JSON.parse(sim) : null)
      const mine = row.id === id
      if (rockets && state && mine) {
        const { arsenal, ...rest } = state
        snapshot = rest
        if (!compact && rest.marks) {
          rest.layout = restoreMarks(layoutFor(room.track), rest.marks)
          delete rest.marks
        }
      }
      let a = rockets ? state?.arsenal : undefined
      let p = state?.player ?? null
      if (compact && a) {
        const { shieldEnd, aim, shots, events, landed } = a
        // Keep full history in the DB for reconnecting defenders. Browsers
        // only render live shots and need their own hit count for results.
        a = {
          ...(mine
            ? lean
              ? {
                  ammo: a.ammo,
                  ready: a.ready,
                  recharge: a.recharge,
                  fired: a.fired,
                  blocks: a.blocks,
                  dodges: a.dodges
                }
              : a
            : {}),
          shieldEnd,
          aim,
          shots: shots.filter((q) => q.end > clock - 12),
          events,
          landed: { [id]: landed[id] || 0 }
        }
      }
      // Own rocket physics is already included in snapshot.
      if (lean && mine && rockets) p = undefined
      if ((compact || lean) && p && !mine) {
        const { s, x, v, vx, roll, impact, boost, finish, cloak, phase, airframe } = p
        p = { s, x, v, vx, roll, impact, boost, finish, cloak, phase, airframe }
      }
      return {
        id: row.id,
        bot: row.bot || undefined,
        kit,
        tick,
        finish,
        stale: !finish && now - stamp > 10000,
        p,
        arsenal: a
      }
    })
  return {
    id,
    rockets,
    snapshot,
    code,
    track: room.track,
    host,
    leg: series?.leg,
    quick: room.listed === 2,
    start: room.start,
    now,
    players
  }
}

export async function handle(request, db) {
  const json = (data, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    check(
      request.method === 'POST' && request.headers.get('content-type')?.startsWith('application/json')
    )
    check(
      !request.headers.has('origin') || request.headers.get('origin') === new URL(request.url).origin,
      'Ungültige Herkunft.',
      403
    )
    check(Number(request.headers.get('content-length')) <= 8192)
    const reader = request.body.getReader()
    const decoder = new TextDecoder()
    let data = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      data += decoder.decode(value, { stream: true })
      if (data.length > 8192) {
        await reader.cancel()
        check(false)
      }
    }
    let body
    try {
      body = JSON.parse(data)
    } catch {
      check(false)
    }
    return json(await raceApi(db, body))
  } catch (e) {
    if (e.status) return json({ error: e.message }, e.status)
    console.error('Race API:', e.message)
    return json({ error: 'Rennserver vorübergehend nicht erreichbar.' }, 503)
  }
}
