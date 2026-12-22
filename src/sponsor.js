const contracts = [
  [
    'Apex',
    'Aufs Podium fahren',
    75,
    (g) => !g.solo && g.rule !== 'stunt' && g.position >= 1 && g.position <= 3
  ],
  ['Flux', '3 Turbofelder treffen', 55, (g) => g.pads >= 3],
  ['Orion', '2 Raketentreffer landen', 100, (g) => g.combat?.hits >= 2]
]

// Keep offer IDs stable. Each pack is a reusable four-channel workshop preset.
const paints = [
  ['Korallenriff', 100, ['#ff625c', '#271d51', '#9bfbea', '#42ffe4']],
  ['Sonnenfinsternis', 250, ['#131425', '#5a362f', '#ffcf69', '#ff7024']],
  ['Polargeist', 400, ['#d8fbff', '#03629a', '#ff98de', '#5defff']],
  ['Pulsar', 600, ['#6d22c6', '#20143d', '#ccff00', '#ff4aee']]
]

const paid = new WeakSet()
const valid = (id, list) => Number.isInteger(id) && id >= 0 && id < list.length
const limit = 9999999

export function readSponsor(value) {
  return {
    credits:
      Number.isSafeInteger(value?.credits) && value.credits >= 0 ? Math.min(limit, value.credits) : 0,
    contract: valid(value?.contract, contracts) ? value.contract : 1,
    owned: paints.map((_, i) => Array.isArray(value?.owned) && value.owned[i] === true)
  }
}

export function sponsorReward(profile, game) {
  if (
    game.online ||
    !Number.isFinite(game.player?.finish) ||
    game.player.finish <= 0 ||
    paid.has(game.player)
  )
    return 0
  paid.add(game.player)
  const state = (profile.sponsor = readSponsor(profile.sponsor))
  const [, , bonus, meets] = contracts[state.contract]
  const credit = Math.min(limit - state.credits, 50 + (meets(game) ? bonus : 0))
  state.credits += credit
  return credit
}

export function sponsorAction(profile, name, id) {
  const state = readSponsor(profile.sponsor)
  if (name === 'signSponsor' && valid(id, contracts)) {
    state.contract = id
  } else if (name === 'sponsorPaint' && valid(id, paints)) {
    const [, price, colors] = paints[id]
    if (!state.owned[id]) {
      if (state.credits < price) return false
      state.credits -= price
      state.owned[id] = true
    }
    profile.workshop = { ...profile.workshop, enabled: true, colors: [...colors] }
  } else return false
  profile.sponsor = state
  return true
}

export function sponsorButton(profile) {
  return `<button data-do="sponsors" id="sponsorShop">Sponsoren & Lacke <b>${readSponsor(profile.sponsor).credits} CR</b></button>`
}

export function sponsorScreen(profile, dialog) {
  const { credits, contract, owned } = readSponsor(profile.sponsor)
  const options = contracts
    .map(
      ([brand, goal, bonus], i) =>
        `<button class="option" data-do="signSponsor" data-id="${i}" aria-pressed="${contract === i}">
      <span><strong>${brand}${i === contract ? ' · Aktiv' : ''}</strong>${goal}</span>
      <b>+${bonus} CR</b>
    </button>`
    )
    .join('')
  const offers = paints
    .map(
      ([label, price, [a, b, c, d]], i) =>
        `<button data-do="sponsorPaint" data-id="${i}" ${!owned[i] && credits < price ? 'disabled' : ''}>
      <i style="background:linear-gradient(115deg,${a} 37%,${b} 38% 65%,${c} 66% 84%,${d} 85%)"></i>
      <strong>${label}</strong>
      <b>${owned[i] ? 'Anlegen' : (credits >= price ? 'Kaufen · ' : '') + price + ' CR'}</b>
    </button>`
    )
    .join('')
  dialog(
    'Sponsoren',
    `<div class="sponsor">
    <p>Jedes Offline-Rennen bringt im Ziel 50 CR. Wähle einen Vertrag für einen Bonus pro Rennen.</p>
    ${options}
    <h3>Sonderlacke <b>${credits} CR</b></h3>
    <div class="sponsorOffers">${offers}</div>
    <p>Ein Kauf ersetzt deine Werkstattfarben. Gekaufte Lacke kannst du jederzeit wieder anlegen.</p>
    <button class="strip primary" data-do="back">Zum Hangar</button>
    </div>`,
    true,
    'Hangar · ' + credits + ' CR'
  )
}
