import { firstCar, models } from './airframes.js'
import { lock, level } from './progress.js'
import { selectModel } from './workshop.js'

export function mountShowroom(profile, { commit, refresh, launch, resetView }, category) {
  const root = document.getElementById('showroom')
  const current = profile.workshop.enabled ? profile.workshop.airframe : 0
  const ids = models.map((_, id) => id)
  let filter = category ?? (current > 0 && current < firstCar ? 'gliders' : 'cars')
  root.innerHTML = `
 <div class="pitTitle"><small>Hangar</small><button class="pitClose" data-do="back" aria-label="Hangar schließen">×</button></div>
 <div class="pitName"><strong>${models[current]}</strong><span>LV ${level(profile.logbook.xp[current])}</span>
 <button id="starCar" title="Favorit umschalten"></button></div>
 <div id="vehicleTabs" role="group" aria-label="Fahrzeuggruppe">
 <button data-kind="cars">Autos · ${ids.length - firstCar}</button>
 <button data-kind="gliders">Gleiter · ${firstCar}</button>
 <button data-kind="favorites">Favoriten</button></div>
 <div class="pitRail">
 <button data-shift="-1" aria-label="Vorherige Fahrzeuge">‹</button>
 <div id="vehicleList" role="group" aria-label="Fahrzeug auswählen"></div>
 <button data-shift="1" aria-label="Weitere Fahrzeuge">›</button></div>
 <div class="pitNote"><span id="vehicleStatus" role="status"></span><button id="spinCar">Ansicht drehen</button></div>`
  const star = root.querySelector('#starCar')
  const line = root.querySelector('#vehicleList')
  const status = root.querySelector('#vehicleStatus')
  const arrows = root.querySelectorAll('[data-shift]')
  const tabs = root.querySelectorAll('[data-kind]')
  function updateArrows() {
    arrows[0].disabled = line.scrollLeft <= 1
    arrows[1].disabled = line.scrollLeft + line.clientWidth >= line.scrollWidth - 1
  }
  function draw() {
    const marked = profile.favorites.includes(current)
    star.textContent = marked ? '★' : '☆'
    star.setAttribute('aria-pressed', String(marked))
    star.setAttribute(
      'aria-label',
      models[current] + (marked ? ' aus Favoriten entfernen' : ' zu Favoriten hinzufügen')
    )
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.kind === filter))
    const items =
      filter === 'favorites'
        ? profile.favorites
        : filter === 'cars'
          ? ids.slice(firstCar)
          : ids.slice(0, firstCar)
    line.innerHTML =
      items
        .map((id) => {
          const gate = lock(profile.logbook, id)
          return `<button data-vehicle="${id}" aria-pressed="${current === id}" aria-label="${models[id]}${gate ? ' · ' + gate : ''}" aria-disabled="${!!gate}" style="--x:${(id % 9) * 12.5}%;--y:${Math.floor(id / 9) * 50}%">
    <i></i><span>${models[id]}</span>${gate ? '<b>Gesperrt</b>' : profile.favorites.includes(id) ? '<b>★</b>' : ''}</button>`
        })
        .join('') || '<span class="noCars">Mit ☆ markierst du dein aktuelles Fahrzeug.</span>'
    status.textContent =
      filter === 'cars'
        ? 'Alle 10 Autos freigeschaltet'
        : filter === 'favorites'
          ? items.length === 1
            ? '1 Favorit'
            : items.length + ' Favoriten'
          : 'Gesperrte Modelle für Infos antippen'
    const active = line.querySelector('[aria-pressed=true]')
    line.scrollLeft = active ? active.offsetLeft - (line.clientWidth - active.offsetWidth) / 2 : 0
    updateArrows()
  }
  for (const tab of tabs)
    tab.onclick = () => {
      filter = tab.dataset.kind
      draw()
    }
  for (const b of arrows)
    b.onclick = () =>
      line.scrollBy({
        left: +b.dataset.shift * line.clientWidth,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      })
  line.onscroll = updateArrows
  const observer = new ResizeObserver(() => {
    if (root.isConnected) updateArrows()
    else observer.disconnect()
  })
  observer.observe(line)
  line.onclick = (e) => {
    const button = e.target.closest('[data-vehicle]')
    if (!button) return
    const id = Number(button.dataset.vehicle)
    if (!selectModel(profile, id)) {
      status.textContent = models[id] + ' · ' + lock(profile.logbook, id)
      return
    }
    const saved = commit()
    refresh(filter)
    document.querySelector('[data-vehicle="' + id + '"]')?.focus({ preventScroll: true })
    document.getElementById('vehicleStatus').textContent = saved
      ? 'Auswahl gespeichert'
      : 'Nur für diese Sitzung'
  }
  star.onclick = () => {
    profile.favorites = profile.favorites.includes(current)
      ? profile.favorites.filter((id) => id !== current)
      : [...profile.favorites, current]
    const saved = commit()
    draw()
    if (!saved) status.textContent = 'Nur für diese Sitzung'
  }
  root.querySelector('#spinCar').onclick = resetView
  document.getElementById('pitStart').onclick = launch
  draw()
}
