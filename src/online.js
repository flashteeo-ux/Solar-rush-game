import { RaceReport } from './race-report.js'
import { logFinish } from './progress.js'
import { save } from './profile.js'
import { encodeLook } from './finish-code.js'
import { paints } from './ships.js'
import { identity as clubKey } from './registration.js'
import { raceLink, superseded } from './link.js'
import { invitePanel } from './club.js'
import { DriveWindow, predictSeconds } from './netstate.js'
import { previewCombat, reconcile, onlineEffects } from './netcombat.js'
import { dialog } from './panels.js'
import { tracks } from './course.js'
import { formatTime } from './profile.js'
import { encode, decode, callsign, DRIFT } from './protocol.js'
import { clamp } from './race.js'
import './online.css'

const $ = (s) => document.querySelector(s)
const ms = (t) => formatTime(t / 1000)
const hulls = ['Solaris', 'Falcon', 'Titan']
const liveURL = 'https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/'
const action = (id, label, primary = false) =>
  '<button class="strip ' + (primary ? 'primary' : '') + '" data-net="' + id + '">' + label + '</button>'
let key
function identity() {
  if (key) return key
  try {
    key = localStorage.getItem('solar-pilot')
  } catch {}
  if (!/^[a-f0-9]{64}$/.test(key || '')) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('')
    try {
      localStorage.setItem('solar-pilot', key)
    } catch {}
  }
  return key
}

async function api(payload, link, deadline) {
  const sent = performance.now()
  const frame =
    link && (payload.op === 'drive' || payload.op === 'watch')
      ? await link.send({ ...payload, key: identity() }, deadline)
      : null
  if (frame === superseded) return superseded
  if (frame) {
    if (frame.status !== 200) throw Object.assign(Error(frame.result.error), { status: frame.status })
    frame.result.transport = 'WS'
    frame.result.serverMs = frame.serverMs
    return frame.result
  }
  const response = await fetch('/api/race', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, key: identity() }),
    signal: AbortSignal.timeout(5200)
  })
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Server offline')
  const result = await response.json()
  if (!response.ok) throw Object.assign(Error(result.error), { status: response.status })
  if (result.start) result.at = sent + (performance.now() - sent) / 2 + result.start - result.now
  return result
}
const teamName = (t) => (t ? 'Cyan' : 'Gold')
function scoreText(room) {
  const [a, b] = room.totals
  return (
    'Gold ' +
    a +
    ' · Cyan ' +
    b +
    (room.players.some((r) => !r.finish && !r.stale)
      ? ' · Zwischenstand'
      : a === b
        ? ' · Remis'
        : ' · Sieg für ' + teamName(b > a))
  )
}
function scoreRows(rows, id) {
  let place = 1
  return rows
    .map((r, i) => {
      if (i && rows[i - 1].ms !== r.ms) place = i + 1
      return `<div class="net-row ${r.id === id ? 'mine' : ''}"><i>${place}</i><strong>${r.team === undefined ? '' : teamName(r.team) + ' · '}${callsign(r.id)}${r.id === id ? ' · Du' : ''}</strong><span>${hulls[r.kit]}</span><b>${ms(r.ms)}</b></div>`
    })
    .join('')
}
export function onlineHub(profile, launch, stop) {
  const link = raceLink((p) => {
    if (game?.combat && !finished && p.tick > ack && p.tick > (game.combat.preview?.tick || 0))
      game.combat.preview = p
  })
  let invitation = new URL(location.href).searchParams.get('room')
  let serial = 0,
    timer,
    room,
    game,
    pending = false,
    active = false
  let v = profile.index,
    board,
    packet = [],
    ack = 0,
    finished = false,
    results = false,
    lastGood = 0,
    windowState = new DriveWindow()
  function cancel() {
    link.close()
    clearTimeout(timer)
    serial++
    active = false
    pending = false
    document.body.classList.remove('watching')
    if (room && !room.spectator && !finished) api({ op: 'leave', code: room.code }).catch(() => {})
    room = game = null
    results = false
    windowState = new DriveWindow()
    packet = []
    ack = 0
    finished = false
  }
  function later(fn, delay) {
    windowState.due = Infinity
    clearTimeout(timer)
    timer = setTimeout(fn, delay)
  }
  function panel(title, body, label = 'World Series') {
    dialog(title, '<div id="net">' + body + '<p id="netError" role="status"></p></div>', !game, label)
    $('#net').onclick = (e) => {
      const b = e.target.closest('[data-net]')
      if (b) act(b.dataset.net)
    }
    $('#net').onkeydown = (e) => {
      if (e.target.id === 'roomKey' && e.key === 'Enter') {
        e.preventDefault()
        act('join')
      }
    }
  }
  function error(e) {
    if ($('#netError'))
      $('#netError').textContent = e.status
        ? e.message
        : 'Keine Verbindung zum Rennserver. Bitte erneut versuchen.'
  }
  function menu() {
    panel(
      tracks[v].name,
      `
      <div class="net-id"><span>${callsign(board.id)}</span><span>${hulls[profile.chassis]} · ${tracks[v].length / 1000} km</span></div>
      ${action('rocketMenu', 'Raketenrennen · Spezialmodus', true)}
      ${action('quick', 'Schnellduell · 1 gegen 1', true)}
      <div class="net-pair">${action('create', 'Offener Raum')}${action('private', 'Privater Raum')}</div>

      <div class="net-pair">${action('series', 'Privatcup · 3 Läufe')}${action('rocketSeries', 'Raketencup · 3 Läufe')}</div>
      <div class="net-pair"><input id="roomKey"  aria-label="Raumcode" placeholder="Raumcode" maxlength="6" autocapitalize="characters" autocomplete="off">${action('join', 'Beitreten')}</div>
       <div class="net-pair">${action('watch', 'Zuschauen')}${action('clanRoom', 'Clan-Rennen')}</div>
      <div class="net-pair">${action('season', 'Weltsaison')}${action('clans', 'Clan-Rang')}</div>
      ${action('world', 'Wochen-WM · 3 Kurse')}
      <div class="net-pair net-leagues">${action('trial', 'Weltranglauf')}${action('week', 'Wochenliga')}</div>
      <div class="net-head">Offene Räume<button data-net="refresh">Aktualisieren</button></div>
      ${board.rooms.map((r) => `<button data-net="${r.code}" class="option">${r.rockets ? 'Raketen · ' : ''}${tracks[r.track].name} · ${r.size}/8 <b>Mitfahren</b></button>`).join('') || '<p>Kein offener Raum. Eröffne das erste Rennen.</p>'}
      <div class="net-head">Weltrangliste<button data-net="scores">Top 50</button></div>
      ${scoreRows(board.scores.slice(0, 3), board.id) || '<p>Hier ist noch kein Pilot im Ziel.</p>'}
      <p>Nur klassische Rennen zählen für die Ranglisten. Dein automatisch vergebener Rufname, der Gleiter und deine Bestzeit sind in der Rangliste sichtbar. Deine Pilotenkennung bleibt in diesem Browser.</p>
      `,
      'Online · bis zu 8 Piloten'
    )
  }
  function rocketMenu() {
    panel(
      'Raketenrennen',
      `
 <div class="net-id">Bis zu 8 · Mit KI · Ohne Rangliste</div>
 <p><b>E · Rakete</b> trifft den nächsten Gleiter vor oder neben dir. Turbofelder liefern Munition.</p>
 <p><b>Q · Schild</b> schützt 1,2 Sekunden. Bei Alarm kurz vor dem Einschlag ausweichen oder den Schild zünden. Auf dem Handy die Symbole antippen.</p>
 ${action('rocketPrivate', 'Privater Raum für Freunde', true)}
 ${action('rocketSquad', 'Teamkampf · 4 gegen 4')}
 <p>Privates Teamrennen mit KI. Die Plätze bringen 8 bis 1 Punkt, jeder Treffer zwei. Verbündete bleiben verschont.</p>
 ${action('rocketOpen', 'Offener Raketenraum')}
 ${action('menu', 'Online-Menü')}
 `,
      tracks[v].name
    )
  }
  async function open(index = profile.index, rockets = false) {
    cancel()
    active = true
    v = index
    const generation = serial
    if (location.protocol === 'file:') {
      panel(
        'Online spielen',
        '<p>Öffne die Serverversion für Live-Rennen und die gemeinsame Rangliste.</p><a class="strip primary" href="' +
          liveURL +
          '">Online spielen</a>'
      )
      return
    }
    // An invite needs only its code. A slow leaderboard must never block entry.
    if (invitation && /^[A-Z2-9]{6}$/.test(invitation)) {
      panel(
        'Einladung zum Rennen',
        '<div class="net-pair"><input id="roomKey" aria-label="Raumcode" maxlength="6" autocapitalize="characters" autocomplete="off">' +
          action('join', 'Beitreten', true) +
          '</div>' +
          action('watch', 'Zuschauen') +
          action('refresh', 'Online-Menü'),
        'World Series · Raumlink'
      )
      $('#roomKey').value = invitation
      invitation = null
      return
    }
    panel('Online', '<p>Rangliste wird geladen …</p>')
    try {
      const b = await api({ op: 'board', track: v })
      if (serial !== generation) return
      board = b
      if (rockets) return rocketMenu()
      menu()
    } catch (e) {
      if (serial !== generation) return
      panel(
        'Online',
        action('refresh', 'Erneut verbinden', true) + '<a href="' + liveURL + '">Online spielen</a>'
      )
      error(e)
    }
  }
  function weekBoard(data) {
    const date = (stamp) =>
      new Date(stamp).toLocaleDateString('de-DE', { timeZone: 'UTC', day: '2-digit', month: '2-digit' })
    const p = data.personal
    const mine = p
      ? 'Dein Platz · ' + p.rank + ' · ' + p.points + ' Punkte'
      : 'Dein erstes Online-Ziel bringt Punkte.'
    const list = data.rows
      .map(
        (r) =>
          `<div class="net-row ${r.id === data.id ? 'mine' : ''}"><i>${r.rank}</i><strong>${callsign(r.id)}${r.id === data.id ? ' · Du' : ''}</strong><span>${r.courses} ${r.courses === 1 ? 'Kurs' : 'Kurse'}</span><b>${r.points} Pkt.</b></div>`
      )
      .join('')
    panel(
      'Wochenliga',
      `<div class="net-id">${mine}</div>
    <p>Deine beste Zeit je Strecke zählt von Montag bis Sonntag (UTC). Die Punkte ändern sich mit deiner Platzierung.</p>
    <details><summary>Wertung anzeigen</summary><p>Die ersten zehn Plätze bringen 100, 80, 60, 50, 40, 32, 25, 20, 15 oder 10 Punkte. Ab Platz 11 gibt es 5 Punkte. Bei Zeitgleichheit teilen sich Piloten einen Platz.</p></details>
    ${action('trial', 'Weltranglauf starten', true)}
    ${action('menu', 'Online-Menü')}
    <div class="net-head">Top 50 · Alle Strecken</div>
    ${list || '<p>Die neue Woche hat begonnen. Sichere dir die ersten Punkte.</p>'}`,
      date(data.since) + ' – ' + date(data.until - 1) + ' · UTC'
    )
  }
  function leaderboard() {
    panel(
      'Weltrangliste',
      `<p>${board.personal ? 'Dein Platz · ' + board.personal.rank + ' · ' + ms(board.personal.ms) : 'Fahre einen Weltranglauf für deine erste Zeit.'}</p>${action('trial', 'Weltranglauf starten', true)}${action('menu', 'Online-Menü')}<div class="net-head">Top 50 · Bestzeiten</div>${scoreRows(board.scores, board.id)}`,
      tracks[v].name
    )
  }
  function lobby() {
    if (room.quick) {
      panel(
        'Schnellduell',
        `
      <div class="net-search">Suche läuft …</div>
      <p>Die Suche bevorzugt eine ähnliche Bestzeit und öffnet sich nach 20 Sekunden. Das Duell beginnt automatisch, sobald ein zweiter Pilot auf ${tracks[room.track].name} sucht. Ihr startet gleichzeitig und fliegt ohne Kontakt.</p>
      <div id="pilots"></div>
      ${action('refresh', 'Suche abbrechen')}`,
        tracks[room.track].name + ' · 1 gegen 1'
      )
      return
    }
    panel(
      'Raum ' + room.code,
      `
    <div class="net-id"><span>${tracks[room.track].name}</span><button data-net="copy">Link kopieren</button></div>
    <div id="pilots"></div>
    <div id="clubInvites"></div>${room.clan ? '<p>Clan-Rennen · Zwei Clans erforderlich. Die schnellste Zeit je Strecke zählt.</p>' : ''}${room.leg ? '<p>Privatcup · Lauf ' + room.leg + '/3 · Punkte für Piloten nach Platz · 10 / 8 / 6 / 5 / 4 / 3 / 2 / 1. KI fährt außer Wertung.</p>' : ''}
    <p>${room.host ? 'Teile den Code mit bis zu sieben weiteren Piloten.' : 'Der Gastgeber startet das Rennen.'} ${room.rockets ? 'Raketenrennen · E feuert, Q schützt. Keine Ranglistenpunkte.' : 'Das Rennen läuft ohne Kontakt und ohne Pause.'}</p>
    ${room.host ? '<label class="net-fill"><input type="checkbox" id="fillBots" checked> Freie Plätze mit KI auffüllen <b id="botCount"></b></label>' + action('go', 'Rennen starten', true) : ''}
    ${action('refresh', 'Raum verlassen')}`,
      room.squad
        ? 'Gold gegen Cyan · 4 gegen 4'
        : room.rockets
          ? 'Raketenrennen · Spezialmodus'
          : 'Startaufstellung'
    )
  }

  function accept(data) {
    const first = !room
    room = data
    v = room.track
    if (room.start) {
      lastGood = performance.now()
      if (room.spectator) return spectate()
      link.connect()
      game = launch(room)
      game.report = new RaceReport()
      game.lastSync = lastGood
      game.player.team = room.players.find((p) => p.id === room.id)?.team
      game.enemies = room.players
        .filter((p) => p.id !== room.id)
        .map((r) => ({
          ...game.player,
          ...r.p,
          team: r.team,
          id: r.id,
          name: callsign(r.id),
          kit: r.kit
        }))
      game.field = [game.player, ...game.enemies]
      sync()
      return
    }
    if (first) {
      lobby()
      if ($('#clubInvites')) invitePanel($('#clubInvites'), room.code, identity())
    }
    if ($('#netError')) $('#netError').textContent = ''
    $('#pilots').innerHTML = room.players
      .map(
        (r) =>
          '<div class="net-row ' +
          (r.id === room.id ? 'mine' : '') +
          '"><strong>' +
          (room.squad ? 'Team ' + teamName(r.team) + ' · ' : '') +
          callsign(r.id) +
          (r.id === room.id ? ' · Du' : '') +
          '</strong><b>' +
          hulls[r.kit] +
          '</b></div>'
      )
      .join('')
    if (room.host && !room.quick) {
      const fill = $('#fillBots')
      if (room.squad) {
        fill.checked = true
        fill.disabled = true
      }
      if (room.clan) {
        fill.checked = false
        fill.disabled = true
      }
      const update = () => {
        const free = 8 - room.players.length
        $('#botCount').textContent = fill.checked && free ? '+' + free + ' KI' : ''
        $('[data-net=go]').disabled = !fill.checked && room.players.length < 2
      }
      fill.onchange = update
      update()
    }
    later(() => act('sync'), 1050)
  }
  function championship(data, op) {
    const title = op === 'clans' ? 'Clan-Rang' : op === 'world' ? 'Wochen-WM' : 'Weltsaison'
    panel(
      title,
      '<p>' +
        (data.tour ? 'Montag bis Sonntag · drei Kurse' : data.month + ' · alle Strecken') +
        ' · UTC. Zuerst zählt die Zahl der Kurse, dann die Summe der Bestzeiten. ' +
        (op === 'clans' ? 'Nur Clan-Rennen zählen.' : 'Klassische Online-Rennen zählen.') +
        '</p>' +
        (data.tour || []).map((id) => action('world-' + id, tracks[id].name)).join('') +
        data.rows
          .map(
            (r) =>
              '<div class="net-row"><strong>' +
              r.rank +
              ' · ' +
              (op === 'clans' ? r.id : callsign(r.id)) +
              (r.id === data.id ? ' · Du' : '') +
              '</strong><span>' +
              r.courses +
              ' Kurse</span><b>' +
              (r.total / 1000).toFixed(2) +
              ' s</b></div>'
          )
          .join('') +
        action('menu', 'Zurück')
    )
  }
  function spectate() {
    const generation = serial
    document.body.classList.add('watching')
    game = launch(room)
    game.spectator = true
    const eligible = (p) => p?.p && !p.stale && !p.finish && !p.p.cloak
    room.id = (room.players.find(eligible) || room.players[0]).id
    game.enemies = room.players
      .filter((p) => p.id !== room.id)
      .map((p) => ({ ...game.player, id: p.id, name: callsign(p.id), kit: p.kit }))
    game.field = [game.player, ...game.enemies]
    const label = $('#follow strong')
    const buttons = document.querySelectorAll('#follow button')
    function focusPilot(next) {
      // Swap the two identities in place. Snap their positions to the new
      // packet so the camera never flies through the intervening traffic.
      if (next && next.id !== room.id) {
        const other = game.enemies.find((r) => r.id === next.id)
        if (other) {
          other.id = room.id
          room.id = next.id
        }
      }
      const own = room.players.find((p) => p.id === room.id)
      const name = own ? callsign(own.id) : 'Zuschauer'
      if (label.textContent !== name) label.textContent = name
      const canSwitch = room.players.some((p) => p.id !== room.id && eligible(p))
      for (const b of buttons) b.disabled = !canSwitch
      if (own) {
        game.chassis = own.kit
        if (game.combat) game.combat.shieldEnd = own.arsenal?.shieldEnd || 0
      }
      for (const [i, r] of game.field.entries()) {
        const row = room.players.find((p) => p.id === (i ? r.id : room.id))
        r.team = row?.team
        r.out = !row || row.stale
        r.target = row?.p
        if (row?.p) {
          if (r.seenId !== row.id) {
            r.seenId = row.id
            r.name = callsign(row.id)
            r.s = row.p.s
            r.x = row.p.x
          }
          r.tick = row.tick
          r.kit = row.kit
        }
      }
    }
    game.follow = (direction) => {
      if (serial !== generation) return
      const rows = room.players,
        index = rows.findIndex((p) => p.id === room.id)
      for (let n = 1; n < rows.length; n++) {
        const next = rows[(index + direction * n + rows.length) % rows.length]
        if (eligible(next)) return focusPilot(next)
      }
    }
    focusPilot()
    link.connect()
    const refresh = async () => {
      if (serial !== generation) return
      const sent = performance.now()
      try {
        const data = await api({ op: 'watch', code: room.code }, link)
        if (serial !== generation || data === superseded) return
        lastGood = game.lastSync = performance.now()
        game.ping = Math.round(lastGood - sent)
        game.transport = data.transport || 'HTTP'
        room.players = data.players
        room.totals = data.totals
        const followed = room.players.find((p) => p.id === room.id)
        focusPilot(eligible(followed) ? followed : room.players.find(eligible))
        if (room.players.every((p) => p.stale || p.finish)) {
          finished = true
          link.close()
          stop(true)
          panel(
            room.squad ? scoreText(room) : 'Endstand',
            scoreRows(
              room.players
                .filter((p) => p.finish)
                .map((p) => ({ ...p, ms: p.finish }))
                .sort((a, b) => a.ms - b.ms),
              ''
            ) + actionHome()
          )
          return
        }
      } catch (e) {
        if (serial !== generation) return
        if (e.status === 404 || performance.now() - lastGood > 10000) {
          link.close()
          stop(true)
          panel('Rennen beendet', actionHome())
          return
        }
        return later(refresh, 300)
      }
      // One outstanding request at a time. Count network time toward the 10 Hz interval.
      later(refresh, Math.max(20, 100 - (performance.now() - sent)))
    }
    const actionHome = () => '<button class="strip primary" data-do="home">Hauptmenü</button>'
    refresh()
  }
  async function act(op) {
    if (op.startsWith('world-')) {
      v = Number(op.slice(6))
      op = 'trial'
    }
    if (!active) return
    if (results && ['vote', 'again'].includes(op)) return rematch(op)
    if (results && (op === 'resume' || /^[A-Z2-9]{6}$/.test(op))) {
      const generation = serial
      if (pending) return
      pending = op
      try {
        const data = await api({
          op: op === 'resume' ? 'sync' : 'join',
          code: $('#rematch').dataset.code,
          kit: profile.chassis
        })
        if (generation !== serial) return
        stop()
        active = true
        accept(data)
      } catch (e) {
        if (generation === serial) {
          pending = false
          error(e)
        }
      }
      return
    }
    if (op === 'copy') {
      try {
        await navigator.clipboard.writeText(location.origin + location.pathname + '?room=' + room.code)
        $('[data-net=copy]').textContent = 'Kopiert'
      } catch {
        if ($('#netError')) $('#netError').textContent = 'Raumcode · ' + room?.code
      }
      return
    }
    if (op === 'refresh') return open(v)
    if (op === 'rocketMenu') return rocketMenu()
    if (op === 'menu') return menu()
    if (op === 'scores' && !pending) return leaderboard()
    if (op === 'rank') {
      stop()
      return launchBoard(v)
    }
    // A host click takes priority over an in-flight lobby heartbeat.
    // Invalidate the old response so it cannot redraw the grid after launch.
    if (pending === 'sync' && op === 'go') serial++
    else if (pending) return
    const series = op === 'series' || op === 'rocketSeries'
    const rockets = ['rocketPrivate', 'rocketOpen', 'rocketSeries', 'rocketSquad'].includes(op)
    const byCode = /^[A-Z2-9]{6}$/.test(op)
    const code = byCode
      ? op
      : ['watch', 'join'].includes(op)
        ? $('#roomKey').value.trim().toUpperCase()
        : room?.code
    if (['watch', 'join'].includes(op) && !/^[A-Z2-9]{6}$/.test(code)) {
      $('#netError').textContent = 'Gib den sechsstelligen Raumcode ein.'
      return
    }
    const generation = serial
    pending = op
    clearTimeout(timer)
    try {
      const data = await api({
        rockets,
        squad: op === 'rocketSquad',
        clanRace: op === 'clanRoom',
        club: op === 'clanRoom' || op === 'join' || byCode ? clubKey() : undefined,
        fill: op === 'go' ? $('#fillBots').checked : undefined,
        series,
        op:
          rockets || series || op === 'clanRoom'
            ? 'create'
            : byCode
              ? 'join'
              : op === 'private'
                ? 'create'
                : op,
        code,
        listed: op === 'create' || op === 'rocketOpen',
        track: v,
        kit: profile.chassis
      })
      if (serial !== generation) {
        if (series || rockets || ['create', 'private', 'trial', 'join', 'quick'].includes(op) || byCode)
          api({ op: 'leave', code: data.code }).catch(() => {})
        return
      }
      pending = false
      if (['clans', 'world', 'season'].includes(op)) return championship(data, op)
      if (op === 'week') return weekBoard(data)
      accept(data)
    } catch (e) {
      if (serial !== generation) return
      pending = false
      error(e)
      if (room && [403, 404].includes(e.status)) {
        panel('Raum geschlossen', action('refresh', 'Zurück zum Online-Menü', true))
        error(e)
      } else if (room) later(() => act('sync'), 1400)
    }
  }
  let poll = 0
  async function rematch(op = 'round') {
    const generation = serial,
      request = ++poll
    clearTimeout(timer)
    const root = $('#rematch')
    if (!root) return
    try {
      const data = await api({ op, code: room.code, track: Number($('#voteTrack')?.value) })
      if (serial !== generation || request !== poll || !root.isConnected) return
      if ($('#netError')) $('#netError').textContent = ''
      if (data.standings) {
        const summary = $('#cupStandings')
        summary.textContent =
          (data.leg === 3 ? 'Endstand' : 'Cup · ' + data.leg + '/3') +
          ' · ' +
          data.standings
            .map(([id, score]) => callsign(id) + (id === room.id ? ' (Du)' : '') + ' ' + score)
            .join(' · ')
        if (data.leg === 3) {
          root.remove()
          return
        }
      }
      if (data.next) {
        root.innerHTML = action(room.host ? 'resume' : data.next, 'Revanche beitreten', true)
        root.dataset.code = data.next
        if (room.host) await act('resume')
        return
      }
      $('#tally').textContent = data.ballot.length
        ? data.ballot.map(([i, n]) => tracks[i].name + ' × ' + n).join(' · ')
        : 'Ohne Stimmen bleibt die Strecke. Bei Gleichstand gewinnt die kleinere Kursnummer.'
      later(() => rematch(), 2200)
    } catch (e) {
      if (serial === generation && request === poll && root.isConnected) {
        error(e)
        if (![403, 404].includes(e.status)) later(() => rematch(), 3500)
      }
    }
  }
  function finishBoard() {
    const rows = room.players
      .filter((p) => p.finish)
      .map((p) => ({ ...p, ms: p.finish }))
      .sort((a, b) => a.ms - b.ms)
    if (!results) {
      results = true
      game.position = rows.findIndex((p) => p.id === room.id) + 1
      const xp = logFinish(profile, game)
      if (xp) save(profile)
      panel(
        'Ziel erreicht',
        '<div id="finishes"></div><p id="cupStandings"></p><p id="wait"></p>' +
          (room.rockets ? '<p id="combatScore"></p>' : action('rank', 'Weltrangliste', true)) +
          game.report.html() +
          (xp ? '<p>' + xp + '</p>' : '') +
          (game.reel?.length
            ? '<button class="strip" data-do="reel">Ganzes Rennen ansehen</button>'
            : '') +
          '<button class="strip" data-do="home">Hauptmenü</button>',
        tracks[v].name + (room.rockets ? ' · Raketenrennen' : ' · Online')
      )
    }
    if (room.squad) {
      $('#cupStandings').textContent = scoreText(room)
      const team = game.player.team
      if (!game.teamSettled && room.players.every((p) => p.finish || p.stale)) {
        game.teamSettled = true
        if (room.totals[team] > room.totals[1 - team]) {
          profile.logbook.wins++
          save(profile)
        }
      }
    }
    $('#finishes').innerHTML = scoreRows(rows, room.id)
    if (room.rockets) {
      const own = room.players.find((p) => p.id === room.id)?.arsenal
      const hits = room.players.reduce((sum, p) => sum + (p.arsenal?.landed[room.id] || 0), 0)
      $('#combatScore').textContent =
        hits + ' Treffer · ' + (own?.blocks || 0) + ' abgewehrt · ' + (own?.dodges || 0) + ' ausgewichen'
    }
    const waiting = room.players.filter((p) => !p.finish && !p.stale)
    $('#wait').textContent =
      'Zeit vom Server bestätigt. ' +
      (waiting.length ? waiting.length + ' noch unterwegs.' : 'Rennen abgeschlossen.')
    if (waiting.length) later(sync, 1200)
    else if (!room.clan && !$('#rematch')) {
      $('#wait').insertAdjacentHTML(
        'afterend',
        `<div id="rematch"><label>Nächste Strecke <select id="voteTrack">${tracks.map((t, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${i + 1} · ${t.name}</option>`).join('')}</select></label><p id="tally"></p><div class="net-pair">${action('vote', 'Abstimmen')}${room.host ? action('again', 'Revanche', true) : ''}</div></div>`
      )
      rematch()
    }
  }
  function scheduleDrive(fast = false) {
    if (!game || finished) return
    if (fast) windowState.urgent = true
    const delay = windowState.plan(performance.now(), room.rockets, link.ready, !!windowState.urgent)
    if (delay === null) return
    clearTimeout(timer)
    timer = setTimeout(() => sync(!!windowState.urgent), delay)
  }
  async function sync(priority = false) {
    const generation = serial,
      channel = link,
      tracker = windowState
    if (tracker.inflight >= tracker.capacity(priority)) {
      tracker.due = Infinity
      return
    }
    const sent = performance.now(),
      seq = tracker.send(sent)
    tracker.urgent = false
    const wasFinished = finished
    const inputs = packet.slice(ack, ack + 600)
    if (inputs.length && !game.player.finish) scheduleDrive()
    let data
    try {
      data = await api(
        {
          code: room.code,
          op: inputs.length ? 'drive' : 'sync',
          preview: room.rockets ? 1 : undefined,
          compact: 2,
          look: ack === 0 ? encodeLook(profile, paints) : undefined,
          airframe: ack === 0 ? (profile.workshop.enabled ? profile.workshop.airframe : 0) : undefined,
          from: ack,
          inputs
        },
        channel,
        tracker.deadline()
      )
      if (data === superseded) {
        tracker.inflight--
        if (generation === serial && !finished && !tracker.inflight) scheduleDrive()
        return
      }
    } catch (e) {
      if (generation !== serial) return
      tracker.inflight--
      if ((finished && !wasFinished) || seq < tracker.applied) return
      if ([403, 404, 410].includes(e.status) || performance.now() - lastGood > 10500) {
        clearTimeout(timer)
        if (finished) return
        serial++
        link.close()
        stop(true)
        panel(
          'Verbindung verloren',
          '<p>Das Rennen konnte nicht bestätigt werden.</p><button class="strip primary" data-do="home">Hauptmenü</button>'
        )
      } else if (!tracker.inflight) {
        game.reconnecting = true
        later(sync, finished ? 1200 : 300)
      }
      return
    }
    if (generation !== serial) return
    const me = data.players.find((p) => p.id === data.id)
    const received = performance.now()
    const fresh = tracker.receive(seq, received - sent, me.tick, ack)
    if (inputs.length && !finished)
      game.report.reply(
        received,
        received - sent,
        data.transport || 'HTTP',
        data.serverMs,
        me.tick > ack
      )
    if (finished && !wasFinished) return
    game.ping = Math.round(tracker.rtt)
    game.transport = data.transport || 'HTTP'
    if (!fresh) {
      if (!finished) scheduleDrive()
      return
    }
    room.totals = data.totals
    ack = me.tick
    game.reconnecting = false
    lastGood = game.lastSync = performance.now()
    // Even a newer own acknowledgement may contain an older rival snapshot.
    const previous = room.players
    room.players = data.players.map((p, i) => {
      const prior = previous[i]?.id === p.id ? previous[i] : previous.find((r) => r.id === p.id)
      return prior?.tick > p.tick ? prior : p
    })
    data.players = room.players
    for (const r of game.enemies) {
      const other = room.players.find((p) => p.id === r.id)
      r.out = !other || other.stale
      if (r.out) {
        r.s = -100
        continue
      }
      if (other.p) {
        r.target = other.p
        r.tick = other.tick
      }
    }
    if (room.rockets && !finished) reconcile(game, data, me, packet)
    if (me.finish) {
      clearTimeout(timer)
      if (room.rockets && !finished) game.emit('finish', true)
      finished = true
      link.close()
      if (game.player.finish) return finishBoard()
      return
    }
    if (!game.time) {
      const stagger = parseInt(room.id.slice(0, 2), 16) % 70
      later(sync, clamp(room.at - performance.now() + 30 + stagger, 35, 750))
    } else if (game.player.finish) later(sync, 90)
    else scheduleDrive()
  }
  function update(dt) {
    const horizon = clamp((windowState.rtt + windowState.spread) / 1000 + 0.15, 0.48, 0.85)
    if (room.rockets && game.combat) {
      const c = game.combat,
        decay = Math.exp(-dt * 14)
      c.offsetS = (c.offsetS || 0) * decay
      c.offsetX = (c.offsetX || 0) * decay
    }
    for (const r of game.spectator ? game.field : game.enemies) {
      const p = r.target
      if (!p || r.out) continue
      // With high RTT, ease out the final velocity instead of freezing at
      // 480 ms and teleporting on the next packet. Never predict a finish.
      const lag = Math.max(0, game.time - r.tick / 120)
      const lead = p.finish ? 0 : predictSeconds(lag, horizon)
      const slope = game.course(p.s)
      const predicted = p.s + (lead * p.v) / Math.hypot(1, slope.dx, slope.dy)
      const s = !p.finish ? Math.min(predicted, game.track.length - 0.01) : predicted
      // Advance with the last known velocity before blending the remaining error.
      if (!p.finish && lag < horizon && !r.finish && s > r.s)
        r.s = Math.min(s, r.s + (dt * p.v) / Math.hypot(1, slope.dx, slope.dy))
      const f = Math.abs(s - r.s) > 90 ? 1 : 1 - Math.exp(-dt * (s < r.s ? 10 : 18))
      r.s += (s - r.s) * f
      r.x += (clamp(p.x + p.vx * Math.min(lead, 0.1), -8.91, 8.91) - r.x) * f
      r.cloak = Math.max(0, (p.cloak || 0) - lag * 120)
      r.phase = Math.max(0, (p.phase || 0) - lag * 120)
      r.airframe = p.airframe
      r.look = p.look
      for (const k of ['roll', 'drifting', 'driftTime', 'boost', 'impact', 'v', 'vx', 'finish'])
        r[k] = p[k]
    }
    if (room.rockets) onlineEffects(game, dt)
    game.position = 1 + game.enemies.filter((r) => !r.out && r.s > game.player.s).length
  }
  function step(cmd) {
    const n = encode(cmd) | (room.rockets ? (cmd.fire ? 1024 : 0) | (cmd.shield ? 2048 : 0) : 0)
    const prev = packet.at(-1) ?? 100
    // Send sharp changes early, without promoting every analog stick sample.
    const edge = (prev ^ n) & 768 || Math.abs((n & 255) - (prev & 255)) >= 75
    if (n & 0xf000 || (prev ^ n) & DRIFT || (edge && performance.now() - windowState.sent >= 70))
      scheduleDrive(true)
    if (room.rockets && n & 3072) {
      previewCombat(game, n, packet.length + 1)
      if (n & 3072 & ~(packet.at(-1) || 0)) scheduleDrive(true)
    }
    packet.push(n)
    return decode(n)
  }
  function showResult() {
    panel(
      'Im Ziel',
      '<p>Server prüft deine Zeit …</p><button class="strip" data-do="home">Hauptmenü</button>'
    )
  }
  async function launchBoard(index) {
    await open(index)
    if (active && $('#roomKey')) leaderboard()
  }
  return { open, cancel, update, step, showResult }
}
