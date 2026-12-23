import { parseCode } from '../src/editor.js'
import { weekId } from '../src/apex.js'
const check = (ok, message = 'Ungültige Anfrage.', status = 400) => {
  if (!ok) throw Object.assign(Error(message), { status })
}
const digest = async (value) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
    (n) => n.toString(16).padStart(2, '0')
  ).join('')
const conflict = 'Spielstand inzwischen geändert. Bitte Konto neu öffnen.'
export async function clubApi(db, b, source = 'local', now = Date.now()) {
  check(b && typeof b === 'object')
  const { op, key, other, route } = b
  const q = (sql, ...args) => db.prepare(sql).bind(...args)
  const all = async (...args) => (await q(...args).all()).results
  const one = (...args) => q(...args).first()
  const run = async (...args) => (await q(...args).run()).meta.changes
  if (op === 'register') {
    const bucket = await digest('signup:' + source)
    const limit = await one(
      `INSERT INTO club_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until_ms<=? THEN 1 ELSE hits+1 END,until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END RETURNING hits`,
      bucket,
      now + 600000,
      now,
      now
    )
    check(limit.hits <= 16, 'Zu viele Registrierungen. Bitte in zehn Minuten erneut versuchen.', 429)
    await run('DELETE FROM club_limits WHERE until_ms<?', now)
    const code = Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
      v.toString(16).padStart(2, '0')
    ).join('')
    await run('INSERT INTO club_users(id,secret) VALUES(?,?)', crypto.randomUUID(), await digest(code))
    return { code }
  }
  check(typeof key === 'string' && /^[a-f0-9]{48}$/.test(key), 'Anmeldecode prüfen.', 401)
  const me = await one('SELECT id,name,clan FROM club_users WHERE secret=?', await digest(key))
  check(me, 'Anmeldecode für diesen Server ungültig.', 401)
  const { id } = me
  if (op === 'me') return me
  if (op === 'closeAccount') {
    check(b.confirm === me.name && me.name, 'Pilotennamen prüfen.')
    await run('DELETE FROM club_users WHERE id=?', id)
    return true
  }
  if (op === 'name') {
    check(typeof b.name === 'string' && /^[a-zA-Z0-9_-]{3,18}$/.test(b.name))
    check(
      await run('UPDATE OR IGNORE club_users SET name=? WHERE id=? AND name IS NULL', b.name, id),
      'Name bereits vergeben.',
      409
    )
    return true
  }
  check(me.name, 'Wähle zuerst einen Pilotennamen.', 403)
  if (op === 'backup') return one('SELECT revision,saved_at FROM club_saves WHERE owner=?', id)
  if (op === 'save') {
    check(Array.isArray(b.payload?.records))
    const data = JSON.stringify(b.payload)
    check(data.length <= 6000000, 'Spielstand zu groß.', 413)
    const rev = crypto.randomUUID()
    // One transaction prevents stale saves from overwriting a newer revision.
    const work = [
      b.revision
        ? q(
            'UPDATE club_saves SET revision=?,saved_at=? WHERE owner=? AND revision=?',
            rev,
            now,
            id,
            b.revision
          )
        : q('INSERT OR IGNORE INTO club_saves VALUES(?,?,?)', id, rev, now),
      q(
        'DELETE FROM club_parts WHERE owner=? AND EXISTS(SELECT 1 FROM club_saves WHERE owner=? AND revision=?)',
        id,
        id,
        rev
      )
    ]
    for (let i = 0; i < data.length; i += 400000)
      work.push(
        q(
          'INSERT INTO club_parts SELECT owner,?,? FROM club_saves WHERE owner=? AND revision=?',
          i,
          data.slice(i, i + 400000),
          id,
          rev
        )
      )
    check((await db.batch(work))[0].meta.changes, conflict, 409)
    return true
  }
  if (op === 'load') {
    const parts = await all(
      'SELECT data FROM club_parts JOIN club_saves USING(owner) WHERE owner=? AND revision=? ORDER BY part',
      id,
      b.revision
    )
    check(parts.length, conflict, 409)
    return JSON.parse(parts.map((p) => p.data).join(''))
  }
  if (op === 'erase') {
    check(
      await run('DELETE FROM club_saves WHERE owner=? AND revision=?', id, b.revision),
      conflict,
      409
    )
    return true
  }
  if (op === 'clan') {
    check(b.clan === null || (typeof b.clan === 'string' && /^[A-Z0-9]{2,6}$/.test(b.clan)))
    await run('UPDATE club_users SET clan=? WHERE id=?', b.clan, id)
    return true
  }
  if (op === 'members')
    return all('SELECT name FROM club_users WHERE clan=? ORDER BY name LIMIT 200', me.clan)
  if (op === 'friends')
    return all(
      'SELECT f.*,u.id other,u.name FROM club_contacts f JOIN club_users u ON u.id=CASE WHEN sender=? THEN recipient ELSE sender END WHERE sender=? OR recipient=? ORDER BY u.name',
      id,
      id,
      id
    )
  if (op === 'add') {
    check(
      await run(
        'INSERT OR IGNORE INTO club_contacts(sender,recipient) SELECT ?,id FROM club_users WHERE name=? AND id<>?',
        id,
        b.name,
        id
      ),
      'Name unbekannt oder Anfrage bereits vorhanden.',
      409
    )
    return true
  }
  if (op === 'accept') {
    check(
      await run('UPDATE club_contacts SET accepted=1 WHERE sender=? AND recipient=?', other, id),
      'Keine Anfrage.',
      403
    )
    return true
  }
  const pair = '((sender=? AND recipient=?) OR (sender=? AND recipient=?))'
  if (op === 'remove') {
    await db.batch(
      ['club_contacts', 'club_invites'].map((t) =>
        q('DELETE FROM ' + t + ' WHERE ' + pair, id, other, other, id)
      )
    )
    return true
  }
  if (op === 'invite') {
    check(
      await run(
        `INSERT OR REPLACE INTO club_invites SELECT ?,?,code,? FROM rooms WHERE code=? AND start=0 AND expires>? AND EXISTS(SELECT 1 FROM racers WHERE room=code AND id=?) AND EXISTS(SELECT 1 FROM club_contacts WHERE accepted=1 AND ${pair})`,
        id,
        other,
        now,
        b.code,
        now,
        b.pilot,
        id,
        other,
        other,
        id
      ),
      'Raum oder Freundschaft nicht verfügbar.',
      403
    )
    return true
  }
  if (op === 'inbox')
    return all(
      'SELECT i.code,u.name,i.sent FROM club_invites i JOIN rooms r ON r.code=i.code JOIN club_users u ON u.id=i.sender WHERE recipient=? AND sent>? AND r.expires>? AND r.start=0 ORDER BY sent DESC',
      id,
      now - 300000,
      now
    )
  if (op === 'routes')
    return all(
      'SELECT r.*,u.name,(SELECT count(*) FROM club_likes WHERE route=r.id) likes,EXISTS(SELECT 1 FROM club_likes WHERE route=r.id AND pilot=?) liked FROM club_routes r JOIN club_users u ON u.id=r.pilot ORDER BY created DESC LIMIT 50',
      id
    )
  if (op === 'publish') {
    check(typeof b.title === 'string' && b.title.trim().length >= 3 && b.title.length <= 32)
    try {
      parseCode(b.code)
    } catch {
      check(false, 'Streckencode ungültig.')
    }
    check(
      await run(
        'INSERT OR IGNORE INTO club_routes VALUES(?,?,?,?,?)',
        crypto.randomUUID(),
        id,
        b.title,
        b.code,
        now
      ),
      'Strecke bereits veröffentlicht.',
      409
    )
    return true
  }
  if (op === 'delete') {
    check(
      await run('DELETE FROM club_routes WHERE id=? AND pilot=?', route, id),
      'Kein eigener Kurs.',
      403
    )
    return true
  }
  if (op === 'like') {
    if (b.on)
      await run('INSERT OR IGNORE INTO club_likes SELECT id,? FROM club_routes WHERE id=?', id, route)
    else await run('DELETE FROM club_likes WHERE route=? AND pilot=?', route, id)
    return true
  }
  if (op === 'board')
    return all(
      'SELECT name,clan,count(*) legs,sum(ms) total FROM club_times JOIN club_users ON id=pilot WHERE season=? GROUP BY pilot ORDER BY legs DESC,total,name LIMIT 100',
      weekId(now)
    )
  if (op === 'post') {
    check(b.week === weekId(now) && Array.isArray(b.times) && b.times.length === 3)
    const items = []
    b.times.forEach((ms, leg) => {
      if (ms === null) return
      check(Number.isInteger(ms) && ms >= 5000 && ms < 3600000)
      items.push(
        q(
          'INSERT INTO club_times VALUES(?,?,?,?) ON CONFLICT(pilot,season,leg) DO UPDATE SET ms=min(ms,excluded.ms)',
          id,
          b.week,
          leg,
          ms
        )
      )
    })
    check(items.length)
    await db.batch(items)
    return true
  }
  check(false)
}

export async function clubHandler(request, db, source) {
  const send = (data, status = 200) =>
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
    const reader = request.body?.getReader()
    check(reader)
    let size = 0,
      text = ''
    const decoder = new TextDecoder()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      check(size <= 6500000, 'Datei zu groß.', 413)
      text += decoder.decode(value, { stream: true })
    }
    const body = JSON.parse(text + decoder.decode())
    if (body?.op === 'invite') {
      check(typeof body.pilot === 'string' && /^[0-9a-f]{64}$/.test(body.pilot))
      body.pilot = (await digest(body.pilot)).slice(0, 32)
    }
    return send(await clubApi(db, body, source))
  } catch (e) {
    return send(
      { error: e.status ? e.message : 'Anfrage konnte nicht verarbeitet werden.' },
      e.status || 400
    )
  }
}
