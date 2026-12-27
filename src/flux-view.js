import { classes, stages, available, opponent, tiers, total, target } from './flux.js'
import { tracks } from './course.js'
import { formatTime } from './profile.js'
import './flux.css'
const marks = (mask) => [1, 2, 4].map((bit) => (mask & bit ? '★' : '☆')).join('')
const number = (n) => String(n).padStart(2, '0')
export function fluxMenu(profile, dialog) {
  const score = total(profile.flux)
  const cards = classes
    .map((title, division) => {
      const locked = score < tiers[division]
      const rows = stages
        .map((v, i) => {
          if (Math.floor(i / 4) !== division) return ''
          const r = profile.flux[i]
          return `<button data-do="runFlux" data-id="${i}" ${locked ? 'disabled' : ''}>
     <em>${number(i + 1)}</em><span>${tracks[v].name}<small>${opponent(i)} · ${r.ms ? formatTime(r.ms) : 'Duell'}</small></span><b>${marks(r.mask)}</b></button>`
        })
        .join('')
      return `<section class="fxClass"><h3>${title}<small>${locked ? 'Ab ' + tiers[division] + ' ★' : target(division * 4) + ' Ringe'}</small></h3>${rows}</section>`
    })
    .join('')
  dialog(
    'Flux-Liga',
    `<div id="fxMenu"><div class="fxSummary"><strong>${score} / 36 ★</strong><i><b style="width:${(score / 36) * 100}%"></b></i><span>${profile.sponsor.credits} CR</span></div>
 <p>Fliege durch drei Ringe in Folge für einen Extraschub. Je ein Stern für Zieleinlauf, Sieg und das Ringziel der Klasse. Jeder neue Stern bringt 75 CR.</p>
 <div class="fxGrid">${cards}</div></div>`,
    true,
    'Solar Rush 10.4 · ' + (score === 36 ? 'Ligameister' : '12 Duelle')
  )
}
export function fluxFinish(profile, g, result, xp, saved, dialog) {
  const i = g.fluxStage,
    f = g.flux
  const next = stages.findIndex((_, j) => j > i && available(profile.flux, j) && !profile.flux[j].ms)
  const delta = result.before ? Math.round(g.player.finish * 1000) - result.before : null
  const track = f.you.history.map((hit) => `<i class="${hit ? 'on' : ''}"></i>`).join('')
  dialog(
    g.position === 1 ? 'Duell gewonnen' : 'Duell beendet',
    `<div id="fxFinish"><div class="fxSummary"><strong>${formatTime(g.player.finish)}</strong><span>${delta === null ? 'Erster Lauf' : (delta > 0 ? '+' : '') + (delta / 1000).toFixed(3).replace('.', ',') + ' s'}</span></div>
 <div class="fxMarks">${track}</div><p>Du · ${f.you.hits} Ringe &nbsp; / &nbsp; ${opponent(i)} · ${f.rival.hits} Ringe<br>Beste Serie · ${f.you.peak} &nbsp; / &nbsp; Schübe · ${f.you.bursts}</p>
 <div class="fxGoals">${['Ziel', 'Sieg', target(i) + ' Ringe'].map((s, k) => `<b>${result.earned & (1 << k) ? '★' : '☆'} ${s}</b>`).join('')}</div>
 <p>+${xp} XP · +${result.cr} CR · ${total(profile.flux)} / 36 ★${saved ? '' : ' · Speichern fehlgeschlagen'}</p>
 ${next >= 0 ? `<button class="strip primary" data-do="runFlux" data-id="${next}">Weiter · ${tracks[stages[next]].name}</button>` : ''}
 <button class="strip" data-do="restart">Nochmal</button><button class="strip" data-do="flux">Zur Liga</button><button class="strip" data-do="home">Hauptmenü</button></div>`,
    false,
    classes[Math.floor(i / 4)] + ' · ' + g.track.name
  )
}
export function fluxHud(root, g) {
  const { you, gates, rival } = g.flux
  const gate = gates[you.next]
  const distance = gate ? Math.max(0, Math.ceil((gate.s - g.player.s) / 5) * 5) : 0
  const bonus = you.burst > 0
  const label = gate
    ? ['◀ LINKS', '● MITTE', 'RECHTS ▶'][gate.lane] + ' · ' + distance + ' m'
    : 'ZIELSPRINT'
  root.classList.toggle('surge', bonus)
  const texts = [
    label,
    you.hits +
      '/10 ◉  ·  ' +
      (bonus ? 'FLUX' : '◆'.repeat(you.chain % 3) + '◇'.repeat(3 - (you.chain % 3))),
    opponent(g.fluxStage) + ' · ' + rival.hits + ' ◉'
  ]
  for (let i = 0; i < 3; i++)
    if (root.children[i].textContent !== texts[i]) root.children[i].textContent = texts[i]
}
