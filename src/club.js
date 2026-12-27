import { api, identity, login as setSession, credentials } from './registration.js'
import { weekId, itinerary, legNames } from './apex.js'
import { formatTime, save, validateProfile } from './profile.js'
import { tracks } from './course.js'
import { importCourse, selectedCourse } from './editor.js'
import './club.css'

const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const time = (ms) => (ms ? formatTime(ms / 1000) : 'Offen')
const button = (id, title) => `<button data-club="${id}">${title}</button>`
const line = (name, detail) =>
  `<div class="clubRow"><strong>${escape(name)}</strong><div>${detail}</div></div>`
const fail = (e) => e.message || 'Verbindung fehlgeschlagen.'
export async function invitePanel(root, code, pilot) {
  try {
    if (!identity() || !root.isConnected) return
    const contacts = (await api('friends')).filter((r) => r.accepted)
    if (!contacts.length || !root.isConnected) return
    root.innerHTML =
      '<small>Freunde einladen</small>' +
      contacts.map((r, i) => button(i, escape(r.name))).join('') +
      '<p role="status"></p>'
    root.onclick = async (e) => {
      const b = e.target.closest('button')
      if (!b) return
      b.disabled = true
      try {
        await api('invite', { other: contacts[b.dataset.club].other, code, pilot })
        root.querySelector('p').textContent = 'Einladung an ' + b.textContent + ' gesendet.'
      } catch (err) {
        root.querySelector('p').textContent = fail(err)
        b.disabled = false
      }
    }
  } catch {
    root.textContent = 'Freunde offline · Link teilen'
  }
}

export function openClub(profile, dialog, action) {
  const week = weekId(),
    dates = new Date((week * 7 + 11) * 86400000)
  const best = week === profile.apex.week ? profile.apex.times : [null, null, null]
  const count = best.filter(Boolean).length
  const tabs = {
    tour: 'Tour',
    board: 'Wertung',
    friends: 'Freunde',
    clan: 'Clan',
    tracks: 'Strecken',
    account: 'Konto'
  }
  dialog(
    'Apex Club',
    `<div id="club"><div class="clubTabs">${Object.entries(tabs)
      .map(([id, title]) => button(id, title))
      .join('')}</div><div id="clubPage"></div><p id="clubMsg" role="status"></p></div>`,
    true,
    'Solar Rush · 10.4'
  )
  const root = document.querySelector('#club'),
    page = root.querySelector('#clubPage'),
    msg = root.querySelector('#clubMsg')
  let me,
    serial = 0
  const value = (id) => page.querySelector('#' + id).value.trim()
  const announce = (text) => {
    msg.textContent = text
  }
  const guard = async (fn) => {
    try {
      await fn()
    } catch (e) {
      if (page.textContent === 'Lädt …') page.textContent = 'Bitte öffne den Bereich erneut.'
      announce(fail(e))
    }
  }
  const files = document.createElement('div')
  files.className = 'clubFiles'
  files.innerHTML =
    '<details><summary>Spielstand als Datei</summary><p>Übertrage Karriere, Hangar und Tour ohne Anmeldung. Kontocodes und Freundeslisten bleiben außen vor.</p><button id="saveFile">Exportieren</button><button id="loadFile">Importieren</button><button id="undoFile">Vorigen Stand laden</button><input type="file" accept=".json" hidden></details>'
  msg.before(files)
  const fileInput = files.querySelector('input')
  const previous = 'solar-import-backup'
  const restore = (payload) => {
    if (!Array.isArray(payload?.records)) throw Error('Ungültiger Spielstand.')
    const next = validateProfile(payload)
    if (
      !confirm(
        'Spielstand mit ' +
          next.xp +
          ' XP und ' +
          next.wins +
          ' Siegen laden? Dein aktueller Stand wird gesichert.'
      )
    )
      return
    localStorage.setItem(previous, JSON.stringify(profile))
    if (!save(next)) throw Error('Gerätespeicher voll.')
    location.reload()
  }
  files.querySelector('#saveFile').onclick = () =>
    guard(() => {
      const file = new Blob(
        [JSON.stringify({ game: 'Solar Rush', version: 1, profile: validateProfile(profile) })],
        { type: 'application/json' }
      )
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = 'Solar-Rush-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    })
  files.querySelector('#loadFile').onclick = () => fileInput.click()
  files.querySelector('#undoFile').onclick = () =>
    guard(() => restore(JSON.parse(localStorage.getItem(previous))))
  fileInput.onchange = () =>
    guard(async () => {
      const file = fileInput.files[0]
      fileInput.value = ''
      if (!file) return
      if (file.size > 6500000) throw Error('Datei zu groß.')
      const data = JSON.parse(await file.text())
      if (data.game !== 'Solar Rush' || data.version !== 1)
        throw Error('Keine gültige Solar-Rush-Datei.')
      restore(data.profile)
    })
  let poll
  const observer = new MutationObserver(() => {
    if (!root.isConnected) {
      observer.disconnect()
      serial++
      clearTimeout(poll)
    }
  })
  observer.observe(root.parentElement.parentElement, { childList: true, subtree: true })
  const open = (section, note = '') =>
    guard(async () => {
      const token = ++serial
      clearTimeout(poll)
      root
        .querySelectorAll('.clubTabs button')
        .forEach((b) => b.setAttribute('aria-pressed', b.dataset.club === section))
      page.innerHTML = '<p>Lädt …</p>'
      announce(note)
      const render = (html, handler) => {
        if (serial !== token) return
        page.innerHTML = html
        page.onclick = (e) => {
          const b = e.target.closest('[data-club]')
          if (!b || b.disabled) return
          b.disabled = true
          announce('')
          guard(async () => {
            try {
              await handler(b.dataset.club)
            } finally {
              b.disabled = false
            }
          })
        }
      }
      if (section === 'tour') {
        render(`<div class="clubHero"><small>Wochenserie · bis ${dates.toLocaleDateString('de-DE', { timeZone: 'UTC' })} · 00 Uhr UTC</small><strong>${count === 3 ? time(best.reduce((a, b) => a + b, 0)) : count + ' / 3 Etappen'}</strong><div class="clubBar"><i style="width:${(count * 100) / 3}%"></i></div></div>
 ${itinerary(week)
   .map(
     (i, j) =>
       `<button class="leg" data-do="apex" data-id="${j}"><i>0${j + 1}</i><strong>${tracks[i].name}<span>${legNames[j]} · ${time(best[j])}</span></strong><b>›</b></button>`
   )
   .join('')}
 <p>Die drei besten Etappenzeiten zählen zusammen. Wiederhole jede Etappe beliebig oft. Unter Wertung kannst du deine Zeiten teilen.</p>`)
        return
      }
      if (location.protocol === 'file:')
        return render(
          '<p>Für gemeinsame Rennen und Konten öffne den lokalen Server über die Startdatei im Spieleordner. Die Tour und der Datei-Transfer funktionieren direkt hier.</p>'
        )
      if (!identity()) {
        const login = async (code) => {
          const key = credentials(code)
          await api('me', {}, key)
          if (token !== serial) return
          setSession(key)
          open(section)
        }
        return render(
          `<div class="clubHero"><small>Ohne E-Mail · ${escape(location.host)}</small><strong>Dein Pilotenkonto</strong>Mit Freunden fliegen, Zeiten teilen und Spielstände sichern.</div>
           <div id="access"><p>Du bekommst einen privaten Anmeldecode. Bewahre ihn im Passwortmanager auf. Er gilt nur auf diesem Server. Ohne Code ist keine Wiederherstellung möglich.</p>
           ${button('signup', 'Jetzt registrieren')}
           <p>Schon registriert?</p>
           <input aria-label="Privater Anmeldecode" id="loginCode" type="password" autocomplete="current-password" placeholder="Anmeldecode einfügen">
           ${button('codeLogin', 'Mit Code anmelden')}
</div>`,
          async (op) => {
            if (op === 'signup') {
              announce('Konto wird eingerichtet …')
              const code = (await api('register')).code.match(/.{8}/g).join('-')
              if (!root.isConnected || token !== serial) return
              announce('')
              page.querySelector('#access').innerHTML =
                `<p>Dein Anmeldecode wird nur hier angezeigt. Wer ihn kennt, hat Zugang zu deinem Konto. Teile ihn mit niemandem.</p>
              <code id="privateCode"></code>
              ${button('copyCode', 'Code kopieren')}${button('continue', 'Code gesichert · Weiter')}`
              page.querySelector('#privateCode').textContent = code
              return
            }
            if (op === 'copyCode') {
              try {
                await navigator.clipboard.writeText(page.querySelector('#privateCode').textContent)
                announce('Kopiert. Speichere den Code jetzt sicher.')
              } catch {
                announce('Bitte markiere den Code und kopiere ihn von Hand.')
              }
              return
            }
            if (op === 'continue') return login(page.querySelector('#privateCode').textContent)
            if (op === 'codeLogin') return login(value('loginCode'))
          }
        )
      }
      me = await api('me')
      if (token !== serial) return
      const logout = () => {
        setSession(null)
        me = null
        open('tour', 'Abgemeldet. Lokaler Fortschritt bleibt auf diesem Gerät.')
      }
      if (!me.name)
        return render(
          '<p>Wähle einen öffentlichen Pilotennamen. 3–18 Zeichen, Buchstaben A–Z, Ziffern, _ und -.</p><input id="name" maxlength="18" placeholder="Pilotenname">' +
            button('name', 'Profil erstellen') +
            button('logout', 'Abmelden'),
          async (op) => {
            if (op === 'logout') return logout()
            const name = value('name')
            if (!/^[a-z0-9_-]{3,18}$/i.test(name)) throw Error('Pilotennamen prüfen.')
            await api('name', { name })
            open(section)
          }
        )
      if (section === 'account') {
        const backup = await api('backup')
        return render(
          `<div class="clubHero"><small>Angemeldet</small><strong>${escape(me.name)}</strong>${profile.xp} XP · ${profile.wins} Siege</div><p>Server · ${backup ? new Date(backup.saved_at).toLocaleString('de-DE') : 'Noch keine Sicherung'}</p>
 ${button('upload', 'Spielstand sichern')}${backup ? button('download', 'Sicherung laden') + button('erase', 'Sicherung löschen') : ''}
 <p>Manuelle Sicherung inklusive Karriere, Hangar und Tour. Die Online-Pilotenkennung bleibt auf diesem Gerät. Beim Laden wird dein lokaler Stand gesichert.</p>
 ${button('logout', 'Abmelden')} ${button('closeAccount', 'Konto löschen')}`,
          async (op) => {
            if (op === 'logout') return logout()
            if (op === 'closeAccount') {
              const name = prompt(
                'Konto mit Sicherung, Freunden, Kursen und Clubzeiten auf diesem Server endgültig löschen? Gib zur Bestätigung deinen Pilotennamen ein.'
              )
              if (name === null) return
              await api('closeAccount', { confirm: name })
              return logout()
            }
            if (op === 'upload') {
              if (backup && !confirm('Vorhandenen Server-Spielstand ersetzen?')) return
              const payload = validateProfile(profile)
              await api('save', { payload, revision: backup?.revision })
              return open(section, 'Gesichert.')
            }
            if (op === 'erase') {
              if (confirm('Server-Spielstand löschen?')) {
                await api('erase', { revision: backup.revision })
                open(section)
              }
              return
            }
            if (op === 'download') restore(await api('load', { revision: backup.revision }))
          }
        )
      }
      if (section === 'board') {
        const list = await api('board')
        return render(
          '<p>Community · Top 100 · selbst gemeldete Zeiten. Mehr Etappen zählen zuerst, dann die kürzere Gesamtzeit. Geprüfte Rekorde findest du unter Online.</p>' +
            button('post', 'Meine Zeiten teilen') +
            button('online', 'Weltrangliste') +
            (list
              .slice(0, 100)
              .map((p, i) =>
                line(
                  i + 1 + ' · ' + (p.clan ? '[' + p.clan + '] ' : '') + p.name,
                  p.legs + '/3 · ' + time(p.total)
                )
              )
              .join('') || '<p>Noch keine Zeiten.</p>'),
          async (op) => {
            if (op === 'online') return action('online')
            if (!count || week !== weekId()) throw Error('Fahre zuerst eine aktuelle Etappe.')
            await api('post', { times: best, week })
            open(section, 'Bestzeiten geteilt.')
          }
        )
      }
      if (section === 'friends') {
        const [contacts, invites] = await Promise.all([api('friends'), api('inbox')])
        if (token !== serial) return
        const refresh = async () => {
          if (token !== serial || !root.isConnected) return
          if (
            !document.hidden &&
            !page.querySelector('input:focus') &&
            !page.querySelector('#player')?.value
          ) {
            try {
              const next = await Promise.all([api('friends'), api('inbox')])
              if (token !== serial) return
              if (JSON.stringify(next) !== JSON.stringify([contacts, invites])) return open(section)
            } catch {
              announce('Verbindung unterbrochen. Erneuter Versuch läuft.')
            }
          }
          if (token === serial) poll = setTimeout(refresh, 5000)
        }
        poll = setTimeout(refresh, 5000)
        return render(
          `<p>Dein Name · ${escape(me.name)}. Lass Freunde für Einladungen geöffnet.</p><input id="player" placeholder="Exakter Pilotenname" maxlength="18">${button('add', 'Anfragen')}${button('update', 'Aktualisieren')}
 ${invites.map((r, i) => line(r.name, button('join:' + i, 'Raum ' + escape(r.code)))).join('')}
 ${contacts.map((r, i) => line(r.name, (r.accepted ? 'Freunde' : r.sender === me.id ? 'Gesendet' : button('yes:' + i, 'Annehmen')) + button('remove:' + i, r.accepted ? 'Entfernen' : 'Abbrechen'))).join('')}
 <p>Erstelle zum Einladen unter Online einen privaten Raum. Dort erscheinen deine Freunde.</p>${button('online', 'Online spielen')}`,
          async (op) => {
            const [name, i] = op.split(':')
            if (name === 'online') return action('online')
            if (name === 'join') return location.assign('?room=' + encodeURIComponent(invites[i].code))
            if (name === 'add') {
              await api('add', { name: value('player') })
            } else if (contacts[i]) {
              await api(name === 'yes' ? 'accept' : 'remove', { other: contacts[i].other })
            }
            open(section)
          }
        )
      }
      if (section === 'clan') {
        const list = me.clan ? await api('members') : []
        return render(
          '<p>Offene Clans · Lege ein Kürzel fest oder tritt mit demselben Kürzel deinen Freunden bei. 2–6 Buchstaben oder Ziffern.</p><input id="tag" maxlength="6" placeholder="Clan-Kürzel">' +
            button('enter', 'Beitreten / Gründen') +
            (me.clan
              ? button('leave', 'Verlassen') + list.map((p) => line(p.name, escape(me.clan))).join('')
              : ''),
          async (op) => {
            const clan = op === 'leave' ? null : value('tag').toUpperCase()
            if (clan !== null && !/^[A-Z0-9]{2,6}$/.test(clan)) throw Error('Kürzel prüfen.')
            await api('clan', { clan })
            open(section)
          }
        )
      }
      const routes = await api('routes')
      render(
        '<p>Teile deinen letzten Editor-Entwurf oder öffne einen Community-Kurs im Editor zum Testflug.</p><input id="title" placeholder="Streckenname" maxlength="32">' +
          button('publish', 'Entwurf teilen') +
          button('edit', 'Editor') +
          routes
            .map((r, i) =>
              line(
                r.title + ' · ' + r.name,
                button('fly:' + i, 'Öffnen') +
                  button('like:' + i, (r.liked ? '♥ ' : '♡ ') + r.likes) +
                  (r.pilot === me.id ? button('delete:' + i, 'Löschen') : '')
              )
            )
            .join(''),
        async (op) => {
          const [name, i] = op.split(':'),
            r = routes[i]
          if (name === 'edit') return action('editor')
          if (name === 'fly') {
            importCourse(r.code)
            return action('editor')
          }
          if (name === 'publish') {
            const title = value('title')
            if (title.length < 3) throw Error('Mindestens 3 Zeichen.')
            let code
            try {
              code = selectedCourse()
            } catch {
              throw Error('Erstelle und speichere zuerst eine Strecke im Editor.')
            }
            await api('publish', { title, code })
          }
          if (name === 'like') await api('like', { route: r.id, on: !r.liked })
          if (name === 'delete' && confirm('Veröffentlichung entfernen?'))
            await api('delete', { route: r.id })
          open(section)
        }
      )
    })
  root.querySelector('.clubTabs').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) open(b.dataset.club)
  }
  open('tour')
}
