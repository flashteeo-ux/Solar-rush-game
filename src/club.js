import { register, credentials } from './registration.js'
import { cloud, endpoint, publishable } from './supabase.js'
import { weekId, itinerary, legNames, standings } from './apex.js'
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
async function read(req) {
  const { error, data } = await req
  if (error) throw error
  return data
}
const table = (name) => cloud.from('sr_' + name)
const fail = (e) =>
  e.code === '23505'
    ? 'Schon vorhanden. Prüfe Name, Anfragen oder Streckencode.'
    : e.code === '42501'
      ? 'Zugriff verweigert. Anmeldung und Freundschaft prüfen.'
      : e.code === 'invalid_credentials'
        ? 'Prüfe E-Mail und Passwort.'
        : e.code === 'email_not_confirmed'
          ? 'Bitte bestätige zuerst deine E-Mail.'
          : e.message || 'Verbindung fehlgeschlagen.'
async function friends(id) {
  const rows = await read(
    table('friends').select('*,a:sr_pilots!sender(name),b:sr_pilots!recipient(name)')
  )
  return rows.map((r) => ({
    ...r,
    other: r.sender === id ? r.recipient : r.sender,
    name: (r.sender === id ? r.b : r.a).name
  }))
}
export async function invitePanel(root, code) {
  try {
    if (!cloud) return
    const id = (await cloud.auth.getSession()).data.session?.user.id
    if (!id || !root.isConnected) return
    const contacts = (await friends(id)).filter((r) => r.accepted)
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
        await read(
          table('invites').upsert(
            { recipient: contacts[b.dataset.club].other, code },
            { onConflict: 'sender,recipient' }
          )
        )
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
    'Solar Rush · 6.1'
  )
  const root = document.querySelector('#club'),
    page = root.querySelector('#clubPage'),
    msg = root.querySelector('#clubMsg')
  let user,
    me,
    tab,
    serial = 0,
    channel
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
  const watch = () => {
    if (channel || !user || !root.isConnected) return
    const notify = () => {
      if (!root.isConnected) return
      if (tab === 'friends' && !page.querySelector('input:focus')) open('friends')
      else announce('Neue Club-Nachricht · Öffne Freunde.')
    }
    channel = cloud.channel('club-' + (crypto.randomUUID?.() ?? Date.now()))
    for (const name of ['friends', 'invites'])
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sr_' + name, filter: 'recipient=eq.' + user.id },
        notify
      )
    channel.subscribe((status) => {
      if (['TIMED_OUT', 'CHANNEL_ERROR'].includes(status) && tab === 'friends')
        announce('Live-Verbindung unterbrochen. Zum Abrufen auf Aktualisieren tippen.')
    })
  }
  const observer = new MutationObserver(() => {
    if (!root.isConnected) {
      observer.disconnect()
      serial++
      if (channel) cloud.removeChannel(channel)
    }
  })
  observer.observe(root.parentElement.parentElement, { childList: true, subtree: true })
  const open = (section, note = '') =>
    guard(async () => {
      const token = ++serial
      tab = section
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
        if (cloud) {
          user = (await cloud.auth.getSession()).data.session?.user
          if (serial === token) watch()
        }
        return
      }
      if (!cloud)
        return render(
          '<p>Konten und Community sind in der Webversion verfügbar.</p><a href="https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/">Online spielen</a>'
        )
      user = (await cloud.auth.getSession()).data.session?.user
      if (token !== serial) return
      if (!user) {
        const login = async (code) => {
          const { error } = await cloud.auth.signInWithPassword(credentials(code))
          if (error)
            throw Error(
              error.code === 'invalid_credentials'
                ? 'Anmeldecode ungültig. Bitte vollständig kopieren.'
                : fail(error)
            )
          open(section)
        }
        return render(
          `<div class="clubHero"><small>Kostenlos · Ohne E-Mail</small><strong>Dein Pilotenkonto</strong>Mit Freunden fliegen, Zeiten teilen und Spielstände sichern.</div>
           <div id="access"><p>Du bekommst einen privaten Anmeldecode. Bewahre ihn im Passwortmanager auf. Ohne Code ist keine Wiederherstellung möglich.</p>
           ${button('signup', 'Jetzt registrieren')}
           <p>Schon registriert?</p>
           <input aria-label="Privater Anmeldecode" id="loginCode" type="password" autocomplete="current-password" placeholder="Anmeldecode einfügen">
           ${button('codeLogin', 'Mit Code anmelden')}
           <details><summary>Bestehendes E-Mail-Konto</summary>
           <input type="email" id="email" placeholder="E-Mail" autocomplete="email"><input id="pass" autocomplete="current-password" type="password" placeholder="Passwort">${button('login', 'Anmelden')}</details></div>`,
          async (op) => {
            if (op === 'signup') {
              announce('Konto wird eingerichtet …')
              const code = await register(endpoint, publishable)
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
            if (op === 'login') {
              await read(
                cloud.auth.signInWithPassword({
                  email: value('email'),
                  password: page.querySelector('#pass').value
                })
              )
              open(section)
            }
          }
        )
      }
      watch()
      me = await read(table('pilots').select('*').eq('id', user.id).maybeSingle())
      if (token !== serial) return
      const logout = async () => {
        if (channel) await cloud.removeChannel(channel)
        channel = null
        await read(cloud.auth.signOut({ scope: 'local' }))
        user = me = null
        open('tour', 'Abgemeldet. Lokaler Fortschritt bleibt auf diesem Gerät.')
      }
      if (!me)
        return render(
          '<p>Wähle einen öffentlichen Pilotennamen. 3–18 Zeichen, Buchstaben A–Z, Ziffern, _ und -.</p><input id="name" maxlength="18" placeholder="Pilotenname">' +
            button('name', 'Profil erstellen') +
            button('logout', 'Abmelden'),
          async (op) => {
            if (op === 'logout') return logout()
            const name = value('name')
            if (!/^[a-z0-9_-]{3,18}$/i.test(name)) throw Error('Pilotennamen prüfen.')
            await read(table('pilots').insert({ name }))
            open(section)
          }
        )
      if (section === 'account') {
        const backup = await read(table('saves').select('revision,saved_at').maybeSingle())
        return render(
          `<div class="clubHero"><small>Angemeldet</small><strong>${escape(me.name)}</strong>${profile.xp} XP · ${profile.wins} Siege</div><p>Cloud · ${backup ? new Date(backup.saved_at).toLocaleString('de-DE') : 'Noch keine Sicherung'}</p>
 ${button('upload', 'Spielstand sichern')}${backup ? button('download', 'Cloud laden') + button('erase', 'Cloud löschen') : ''}
 <p>Manuelle Sicherung inklusive Karriere, Hangar und Tour. Die Online-Pilotenkennung bleibt auf diesem Gerät. Beim Laden wird dein lokaler Stand gesichert.</p>
 ${button('restore', 'Lokale Sicherung laden')}${button('logout', 'Abmelden')}`,
          async (op) => {
            if (op === 'logout') return logout()
            if (op === 'upload') {
              if (backup && !confirm('Vorhandenen Cloud-Spielstand ersetzen?')) return
              const payload = validateProfile(profile)
              const rows = await read(
                (backup
                  ? table('saves').update({ payload }).eq('revision', backup.revision)
                  : table('saves').insert({ payload })
                ).select('revision')
              )
              if (!rows.length) throw Error('Cloud-Stand wurde geändert. Konto neu öffnen.')
              return open(section, 'Gesichert.')
            }
            if (op === 'erase') {
              if (confirm('Cloud-Spielstand löschen?')) {
                await read(table('saves').delete().eq('revision', backup.revision))
                open(section)
              }
              return
            }
            const key = 'solar-backup-' + me.id
            const payload =
              op === 'restore'
                ? JSON.parse(localStorage.getItem(key))
                : (await read(table('saves').select('payload').eq('revision', backup.revision).single()))
                    .payload
            if (!payload || !Array.isArray(payload.records)) throw Error('Keine gültige Sicherung.')
            const next = validateProfile(payload)
            if (!confirm('Lokalen Stand durch ' + next.xp + ' XP und ' + next.wins + ' Siege ersetzen?'))
              return
            localStorage.setItem(key, JSON.stringify(profile))
            if (!save(next)) throw Error('Gerätespeicher voll.')
            location.reload()
          }
        )
      }
      if (section === 'board') {
        const rows = []
        for (let from = 0; token === serial; from += 1000) {
          const batch = await read(
            table('times')
              .select('*,sr_pilots(name,clan)')
              .eq('season', week)
              .order('pilot')
              .order('leg')
              .range(from, from + 999)
          )
          rows.push(...batch)
          if (batch.length < 1000) break
        }
        const list = standings(rows)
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
            await read(
              table('times').upsert(
                best.flatMap((ms, leg) => (ms ? [{ season: week, leg, ms }] : [])),
                { onConflict: 'pilot,season,leg' }
              )
            )
            open(section, 'Bestzeiten geteilt.')
          }
        )
      }
      if (section === 'friends') {
        const contacts = await friends(me.id)
        const invites = await read(
          table('invites')
            .select('*,sr_pilots!sender(name)')
            .eq('recipient', me.id)
            .gt('sent_at', new Date(Date.now() - 300000).toISOString())
        )
        return render(
          `<p>Dein Name · ${escape(me.name)}. Lass den Club für Live-Einladungen geöffnet.</p><input id="player" placeholder="Exakter Pilotenname" maxlength="18">${button('add', 'Anfragen')}${button('update', 'Aktualisieren')}
 ${invites.map((r, i) => line(r.sr_pilots.name, button('join:' + i, 'Raum ' + escape(r.code)))).join('')}
 ${contacts.map((r, i) => line(r.name, (r.accepted ? 'Freunde' : r.sender === me.id ? 'Gesendet' : button('yes:' + i, 'Annehmen')) + button('remove:' + i, r.accepted ? 'Entfernen' : 'Abbrechen'))).join('')}
 <p>Erstelle zum Einladen unter Online einen privaten Raum. Dort erscheinen deine Freunde.</p>${button('online', 'Online spielen')}`,
          async (op) => {
            const [name, i] = op.split(':')
            if (name === 'online') return action('online')
            if (name === 'join') return location.assign('?room=' + encodeURIComponent(invites[i].code))
            if (name === 'add') {
              const r = await read(
                table('pilots').select('id').eq('name', value('player')).maybeSingle()
              )
              if (!r || r.id === me.id)
                throw Error('Anderen Pilotennamen prüfen. Großschreibung beachten.')
              await read(table('friends').insert({ recipient: r.id }))
            } else if (contacts[i]) {
              const { sender, recipient } = contacts[i]
              await read(
                (name === 'yes'
                  ? table('friends').update({ accepted: true })
                  : table('friends').delete()
                ).match({ sender, recipient })
              )
            }
            open(section)
          }
        )
      }
      if (section === 'clan') {
        const list = me.clan
          ? await read(table('pilots').select('name').eq('clan', me.clan).order('name'))
          : []
        return render(
          '<p>Offene Clans · Lege ein Kürzel fest oder tritt mit demselben Kürzel deinen Freunden bei. 2–6 Buchstaben oder Ziffern.</p><input id="tag" maxlength="6" placeholder="Clan-Kürzel">' +
            button('enter', 'Beitreten / Gründen') +
            (me.clan
              ? button('leave', 'Verlassen') + list.map((p) => line(p.name, escape(me.clan))).join('')
              : ''),
          async (op) => {
            const clan = op === 'leave' ? null : value('tag').toUpperCase()
            if (clan !== null && !/^[A-Z0-9]{2,6}$/.test(clan)) throw Error('Kürzel prüfen.')
            await read(table('pilots').update({ clan }).eq('id', me.id))
            open(section)
          }
        )
      }
      const routes = await read(
        table('routes')
          .select('*,sr_pilots!pilot(name),sr_likes(pilot)')
          .order('created_at', { ascending: false })
          .limit(50)
      )
      render(
        '<p>Teile deinen letzten Editor-Entwurf oder öffne einen Community-Kurs im Editor zum Testflug.</p><input id="title" placeholder="Streckenname" maxlength="32">' +
          button('publish', 'Entwurf teilen') +
          button('edit', 'Editor') +
          routes
            .map((r, i) =>
              line(
                r.title + ' · ' + r.sr_pilots.name,
                button('fly:' + i, 'Öffnen') +
                  button(
                    'like:' + i,
                    (r.sr_likes.some((x) => x.pilot === me.id) ? '♥ ' : '♡ ') + r.sr_likes.length
                  ) +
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
            await read(table('routes').insert({ title, code }))
          }
          if (name === 'like')
            await read(
              r.sr_likes.some((x) => x.pilot === me.id)
                ? table('likes').delete().match({ pilot: me.id, route: r.id })
                : table('likes').insert({ route: r.id })
            )
          if (name === 'delete' && confirm('Veröffentlichung entfernen?'))
            await read(table('routes').delete().eq('id', r.id))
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
