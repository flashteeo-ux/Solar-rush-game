import { duelMenu, shareDuel } from './duel-ui.js'
import { PracticeRace, scoreTraining } from './practice.js'
import { practiceMenu, practiceResult } from './practice-ui.js'
import { medalRun, commentary } from './masters.js'
import { modules, descriptions } from './modules.js'
import './modules.css'
import { daily as dailyBonus, stats, logFinish } from './progress.js'
import { freeFlight, compass } from './free.js'
import { capture, playback, ReviewClock, markHighlight } from './reel.js'
import { season, standing, chapters, prize, rivals } from './storm.js'
import './storm.css'
import { available, stages, total, target, finishFlux } from './flux.js'
import { fluxMenu, fluxFinish, fluxHud } from './flux-view.js'
import { openClub } from './club.js'
import { apexRecord, itinerary, legNames, weekId } from './apex.js'
import { initNetCombat } from './netcombat.js'
import { extraModes } from './extra.js'
import { sponsorScreen, sponsorAction, sponsorReward } from './sponsor.js'
import './sponsor.css'
import { observe, remember, twinRun } from './twin.js'
import { makeChase, chaseStatus, chaseSummary } from './chase.js'
import { train, learn } from './ai.js'
import { atlasScreen, trackBadges, dialog } from './panels.js'
import { onlineHub } from './online.js'
import { editorScreen } from './editor.js'
import { photoMode } from './photo.js'
import './photo.css'
import './editor.css'
import { mountShowroom } from './showroom.js'
import { paints } from './ships.js'
import { mountWorkshop, dressRivals, rememberDesign } from './workshop.js'
import { award, contractsScreen } from './career.js'
import { modeStatus } from './modes.js'
import { modeScreen, knockoutScreen, isSpecial } from './events.js'
import './workshop.css'
import './showroom.css'
import './career.css'
import './events.css'
import { complete, cupLength } from './cup.js'
import { cupScreen, careerScreen } from './panels.js'
import { dailyRace } from './daily.js'
import { dailyScreen } from './panels.js'
import { sampleReplay, ghostTime } from './replay.js'
import './style.css'
import './panels.css'
import './season.css'
import './infinity.css'
import './launch.css'
import './horizon.css'
import { paintGuide, paintFlanks, paintSlide } from './guide.js'
import './guide.css'
import { initCombat, tickCombat } from './combat.js'
import { combatHud, combatBrief, skills } from './infinity.js'
import { Race, STEP, clamp } from './race.js'
import { tracks } from './course.js'
import { icon } from './icons.js'
import { createWorld } from './scene.js'
import { loadProfile, formatTime, getRecord, record, save, unlocked } from './profile.js'
import { AudioEngine } from './audio.js'
import { setupInput } from './input.js'
import { objective } from './challenges.js'
import {
  settingsScreen,
  closeDialog,
  creditsScreen,
  helpScreen,
  pauseScreen,
  finishScreen,
  garageScreen
} from './panels.js'

const $ = (s) => document.querySelector(s)
const $$ = (s) => document.querySelectorAll(s)
const show = (id, visible) => ($(id).hidden = !visible)
let review = null
const trainingGhosts = new Map()
const profile = loadProfile()
const audio = new AudioEngine()
const online = onlineHub(profile, launchOnline, (lost) => {
  if (lost) {
    setMode('finish')
  } else {
    home()
    overlay = 'online'
  }
})
function launchOnline(room) {
  const rebuild = game.variant !== room.track || game.custom || game.daily
  game = new Race(room.track, event, true)
  game.online = room
  game.spectator = room.spectator
  game.armed = !!room.rockets
  game.chassis = profile.chassis
  game.wide = profile.wide
  audio.setTrack(game.track.theme, game.track.world)
  if (rebuild) world.setTrack(game)
  start()
  return game
}
const driving = () => mode === 'countdown' || mode === 'race'
let world, game, input
let mode = 'loading',
  overlay = '',
  pausedMode
let time = 0,
  menu = 1,
  count = 0,
  noticeUntil = 0,
  turbo = 0,
  rotation = 0,
  preview = profile.paint,
  browsingPaint = false
let lastInput = 0,
  lastHud = 0,
  lastFrame = 0,
  carry = 0,
  lastPaint = 0,
  fastTime = 0,
  slow = 0,
  scale = 1
const controls = {}

function sound() {
  audio.setSound(profile.sound && !profile.mute)
  audio.setMusic(profile.music && !profile.mute)
  const enabled = !profile.mute && (profile.music || profile.sound)
  const button = $('[data-do=sound]')
  button.innerHTML = icon(enabled ? 'sound' : 'mute')
  button.setAttribute('aria-pressed', String(enabled))
  button.title = (enabled ? 'Stummschalten' : 'Ton einschalten') + ' (M)'
}
function showTrack() {
  const last = profile.lastTrack
  const first = last === null
  const touch = navigator.maxTouchPoints > 0
  const launch = $('#launch')
  launch.hidden = first && profile.xp > 0
  $('#record').hidden = !getRecord(profile)
  launch.dataset.do = first ? 'briefing' : 'lastTrack'
  $('#launch strong').textContent = first ? 'Erster Rennlauf' : 'Weiterfahren'
  $('#launch small').textContent = first
    ? touch
      ? 'Links lenken · rechts Turbo halten'
      : '← → Lenken · Shift Turbo · Leertaste Drift'
    : tracks[last].name + (profile.solo ? ' · Zeitfahren' : ' · Rennen')
  launch.title = $('#launch small').textContent
  $('#fluxBanner b').textContent = total(profile.flux) + ' / 36 ★'
  $('#rank').textContent = 'Level ' + String(1 + Math.floor(profile.xp / 500)).padStart(2, '0')
  $('#career b').style.width = (profile.xp % 500) / 5 + '%'
  $('#cupLabel').textContent =
    profile.rounds.length === cupLength
      ? 'Finale'
      : profile.rounds.length
        ? profile.rounds.length + '/' + cupLength
        : 'Flux ' + total(profile.flux) + '/36'

  $('#index').textContent =
    'Strecke ' + String(profile.index + 1).padStart(2, '0') + ' / ' + tracks.length
  $('#distance').textContent = (game.track.length / 1000).toFixed(1).replace('.', ',') + ' km'
  $('#title').title = $('#title').textContent = game.track.name
  $('#best').textContent = formatTime(getRecord(profile)?.time)
  $('#routeBadges').innerHTML = trackBadges(profile)
  $('#startLabel').textContent = profile.solo ? 'Zeitfahren' : 'Rennen starten'
}
function selectTrack(n) {
  const index = (n + tracks.length) % tracks.length
  const rebuild = game?.practice || game?.flux || game?.custom || game?.daily || game?.variant !== index
  profile.index = index
  game = new Race(index, event, profile.solo)
  game.chassis = profile.chassis
  game.wide = profile.wide
  audio.setTrack(game.track.theme, game.track.world)
  if (rebuild) world.setTrack(game)
  showTrack()
}
let clockFallback
function setMode(next) {
  clearInterval(clockFallback)
  // Some devices deliver animation frames very slowly while compiling shaders.
  // Keep recording the same input stream even when a frame has been delayed.
  if (next === 'countdown' && game.online)
    clockFallback = setInterval(() => {
      const now = performance.now()
      if (driving() && now - lastFrame > 60) frame(now, true)
    }, 50)
  mode = next
  document.body.dataset.mode = mode
  show('#lobby', mode === 'menu')
  show('#top', mode === 'menu' || mode === 'garage')
  show('#garage', mode === 'garage')
  show('#hud', driving())
  $('#shade').style.opacity = mode === 'menu' || mode === 'garage' ? '1' : '0'
  audio.setMode(mode === 'garage' ? 'menu' : mode)
  input.reset()
  document.activeElement?.blur()
  lastPaint = 0
}
function home() {
  game.autoView = game.vector = false
  overlay = ''
  closeDialog()
  rotation = 0
  turbo = 0
  menu = 1
  online.cancel()
  changeResolution()
  if (
    game.free ||
    game.practice ||
    game.duelTrial ||
    game.flux ||
    game.apex ||
    game.chase ||
    game.twin ||
    game.cup ||
    game.daily ||
    game.custom ||
    game.online ||
    isSpecial(game)
  )
    selectTrack(profile.index)
  game.reset()
  world.paint(profile.paint, profile.workshop)
  showTrack()
  setMode('menu')
}
function referenceRun() {
  if (game.practice) return game.practice.ghost
  if (game.duelTrial) return game.duel || profile.soloRecords[game.variant]
  if (game.free) return null
  if (game.twin) return game.twin
  if (game.chase) return null
  if (game.flux || game.apex || game.online || game.custom || isSpecial(game)) return null
  if (game.daily) return profile.daily?.day === game.daily ? profile.daily.run : null
  return game.cup ? profile.records[game.variant] : getRecord(profile)
}
let sprint
function start(skip = false) {
  overlay = ''
  closeDialog()
  world.paint(profile.paint, profile.workshop)
  menu = skip ? 0 : 1
  rotation = 0
  turbo = 0
  game.reset()
  configureView()
  $('#hud').classList.toggle(
    'simple',
    !(
      game.online ||
      game.free ||
      game.flux ||
      game.cup ||
      game.chase ||
      game.apex ||
      game.daily ||
      game.twin ||
      isSpecial(game)
    )
  )
  if (
    !game.daily &&
    !game.practice &&
    !game.custom &&
    !game.chase &&
    !game.free &&
    tracks[game.variant] &&
    profile.lastTrack !== game.variant
  ) {
    profile.lastTrack = game.variant
    save(profile)
  }
  game.logged = false
  game.fullReel = true
  game.sampleGap = 1 / 15
  game.reel = game.free || game.spectator || game.endless ? null : []
  game.highlights = []
  game.nextShot = 0
  game.player.trail = profile.trail
  dressRivals(game, profile.workshop)
  if (game.rule === 'storm') game.extra.rival = game.enemies[rivals[standing(profile.storm).level]]
  game.skill = profile.skill
  if (game.online?.rockets) initNetCombat(game)
  else if (game.armed) initCombat(game)
  if (!game.online) capture(game)
  $('#arsenal').hidden = !game.armed
  document.body.classList.toggle('armed', !!game.armed)
  game.airborne = false
  game.calm = profile.calm
  game.cockpit = profile.cockpit
  train(game, profile.learning)
  const reference = game.solo ? referenceRun() : null
  game.ghost = reference?.replay ?? null
  game.ghostFinish = reference?.time
  controls.lap.classList.remove('pace', 'trailing')
  count = game.online ? (game.online.at - performance.now()) / 1000 : skip ? 1.45 : 3.15
  lastFrame = 0
  carry = 0
  setMode('countdown')
  $('#lapInfo').textContent = game.cup
    ? 'GP · ' + (game.variant + 1) + '/' + cupLength
    : game.online
      ? 'Live · ' + game.track.name
      : game.track.name
  $('#radar').innerHTML = (game.online?.players || game.field)
    .map((_, i) => '<i class="p' + i + '"></i>')
    .join('')
  $('#radar').hidden = game.online ? game.online.players.length < 2 : game.solo
  controls.notice.textContent = game.chase
    ? game.pursuit
      ? 'Entkomme der Polizei'
      : 'Erreiche den Kontrollpunkt'
    : game.twin
      ? 'Schlage deinen KI-Zwilling'
      : game.custom
        ? 'Testflug · Eigene Strecke'
        : game.online
          ? 'Online · Ohne Kontakt'
          : game.daily
            ? 'Silber · 25 Sekunden'
            : objective(game.variant)
  if (Object.hasOwn(extraModes, game.rule)) controls.notice.textContent = extraModes[game.rule][1]
  if (game.armed) {
    controls.notice.textContent = navigator.maxTouchPoints
      ? 'Rakete und Schild antippen'
      : 'E · Rakete   Q · Schild'
    $('#lapInfo').textContent = game.online ? 'Raketen · Online' : 'Raketen · ' + skills[game.skill]
  }
  if (game.apex)
    $('#lapInfo').textContent = 'Apex · ' + (game.apex.leg + 1) + '/3 · ' + legNames[game.apex.leg]
  $('#fluxHud').hidden = !game.flux
  if (game.flux)
    controls.notice.textContent =
      'Flux · ' + target(game.fluxStage) + ' Ringe · 3 in Folge für Extraschub'
  if (game.rule === 'squad') controls.notice.textContent = 'Team Gold · E Rakete · Q Schild'
  if (game.rule === 'extreme') controls.notice.textContent = 'Gold + Turbo · Überfliege Hindernisse'
  if (game.online?.squad) controls.notice.textContent = 'Gold gegen Cyan · 4 gegen 4'
  if (game.free) controls.notice.textContent = 'Lenken · Turbo steigt · Bremse sinkt'
  if (game.duel) controls.notice.textContent = 'Geisterduell · ' + formatTime(game.duel.time)
  if (game.practice) controls.notice.textContent = 'Training · Sektor ' + game.practice.sector
  controls.notice.className = 'goal'
  controls.count.textContent = ''
  noticeUntil = time + count
  hud()
}
function pause(automatic = false) {
  if (!driving()) return
  if (game.online) {
    if (automatic) return
    if (overlay === 'retire') {
      overlay = ''
      closeDialog()
      return
    }
    input.reset()
    overlay = 'retire'
    dialog(
      'Aussteigen?',
      '<p>Das Online-Rennen läuft weiter.</p><button class="strip primary" data-do="back">Weiterfahren</button><button class="strip" data-do="home">Rennen verlassen</button>',
      true,
      'Online'
    )
    return
  }
  pausedMode = mode
  setMode('pause')
  pauseScreen(game)
}
function resume() {
  if (mode !== 'pause') return
  overlay = ''
  closeDialog()
  lastFrame = 0
  setMode(pausedMode)
}
function message(text, cls = '', duration = 0.95) {
  controls.notice.textContent = text
  controls.notice.className = cls
  noticeUntil = time + duration
}
function event(name, value) {
  if (!(game.online?.rockets && name === 'finish' && !value)) markHighlight(game, name, value)
  handleEvent(name, value)
  if (
    ['finish', 'caught', 'knockout'].includes(name) &&
    mode === 'finish' &&
    !game.online &&
    game.reel
  ) {
    game.nextShot = 0
    capture(game)
    const panel = $('#modal section')
    if (!panel.querySelector('[data-do=reel]'))
      panel.insertAdjacentHTML(
        'beforeend',
        '<button class="strip" data-do="reel">Ganzes Rennen ansehen</button>'
      )
  }
}
function handleEvent(name, value) {
  if (game.practice && name === 'finish') {
    const result = scoreTraining(game, profile.training)
    trainingGhosts.set(game.practice.key, game.practice.ghost)
    setMode('finish')
    audio.play(result.best ? 'best' : 'finish')
    practiceResult(game, result, save(profile), dialog)
    return
  }
  if (game.online?.rockets && name === 'finish' && !value) return
  if (name === 'finish' && !game.online) {
    game.levelReward = logFinish(profile, game)
    if (game.levelReward) save(profile)
  }
  commentary(profile, game, name)
  if (name === 'front') message('Sonnensturm · Gold gibt Turbo', 'gain', 1.5)
  audio.play(name)
  if (name === 'capacitor') {
    audio.play('pad')
    message('Energie +45', 'gain', 0.6)
  }
  if (name === 'pass') message('Windschatten · Extraschub', 'gain', 0.85)
  if (name === 'skyline') message('Höhenroute · Sperre überfliegen', 'gain', 1.5)
  if (name === 'module') {
    audio.play('shield')
    message(modules[value] + (value === 3 ? ' +45' : ' aktiv'), 'gain', 1)
  }
  if (name === 'breach') {
    audio.play('boost')
    message('Durchbruch · ' + game.extra.breaks, 'gain', 0.75)
  }
  if (name === 'fluxBurst') message('Flux · Extraschub!', 'gain', 1)
  if (name === 'fluxMiss') message('Ring verpasst', 'loss', 0.65)
  if (name === 'split') {
    const delta = game.time - referenceRun()?.splits[value]
    if (Number.isFinite(delta))
      message(
        (delta > 0 ? '+' : '') + delta.toFixed(3).replace('.', ',') + ' s',
        delta > 0 ? 'loss' : 'gain',
        1.4
      )
    else message((value + 1) * 25 + ' %  ·  ' + formatTime(game.time), '', 1.1)
  }
  if (name === 'ring') message(value + ' / 12 · Nova City', 'gain')
  if (name === 'strike') message('Treffer · ' + value, 'gain')
  if (name === 'missileHit') message('Raketentreffer', 'loss')
  if (name === 'block') message('Abgewehrt!', 'gain')
  if (name === 'dodge') message('Ausgewichen!', 'gain')
  if (name === 'hit') message(value + '!', 'loss', 0.73)
  if (name === 'pad') message('Turbo +30', 'gain', 0.74)
  if (name === 'driftBoost') {
    audio.play('boost')
    message('Drift-Boost · ' + value + ' %', 'gain', 0.7)
  }
  if (name === 'drift') message(value ? 'Drift +' + value : 'Drift · Turbo voll', 'gain', 0.8)
  if (name === 'knockout') {
    setMode('finish')
    knockoutScreen(game)
    return
  }
  if (name === 'cut') message(value + ' übrig', 'gain', 0.85)
  if (game.chase && (name === 'caught' || name === 'finish')) {
    setMode('finish')
    const relay = game.chase === 'relay'
    const passed = name === 'finish'
    if (passed && game.endless) {
      const old = game
      requestAnimationFrame(() => {
        if (game === old && mode === 'finish') action('continueRelay')
      })
      return
    }
    const title = relay
      ? passed
        ? 'Etappe geschafft'
        : 'Zeit abgelaufen'
      : passed
        ? 'Entkommen'
        : 'Gestellt'
    dialog(
      title,
      '<p>' +
        chaseSummary(game) +
        '</p>' +
        (relay && passed
          ? '<button class="strip primary" data-do="continueRelay">Nächste Etappe</button>'
          : '') +
        '<button data-do="restart" class="strip">Erneut versuchen</button><button class="strip" data-do="home">Hauptmenü</button>',
      false,
      game.track.name
    )
    return
  }
  if (name === 'finish') {
    if (game.reel && game.online) {
      game.nextShot = 0
      capture(game)
    }
    if (game.twin) {
      setMode('finish')
      const delta = game.player.finish - game.twin.time
      dialog(
        delta < 0 ? 'Zwilling besiegt' : delta > 0 ? 'Zwilling gewinnt' : 'Gleichstand',
        '<p>Du · ' +
          formatTime(game.player.finish) +
          '</p><p>KI-Zwilling · ' +
          formatTime(game.twin.time) +
          '</p><button class="strip primary" data-do="restart">Nochmal</button><button class="strip" data-do="home">Hauptmenü</button>',
        false,
        game.track.name
      )
      return
    }
    if (game.custom) {
      setMode('finish')
      dialog(
        'Testflug',
        '<p>' +
          formatTime(game.player.finish) +
          ' · ' +
          game.pads +
          ' Turbofelder · ' +
          game.hits +
          ' Treffer</p><button data-do="restart" class="strip primary">Nochmal</button><button data-do="editAgain" class="strip">Zum Editor</button><button class="strip" data-do="home">Hauptmenü</button>',
        false,
        game.track.name
      )
      return
    }
    if (game.online) {
      overlay = ''
      setMode('finish')
      online.showResult()
      return
    }
    if (game.flux) {
      learn(game, profile.learning)
      const xp = complete(profile, game)
      const result = finishFlux(profile, game)
      const saved = save(profile)
      setMode('finish')
      if (result.added) audio.play('best')
      fluxFinish(profile, game, result, xp, saved, dialog)
      return
    }
    if (game.apex) {
      const { week, leg } = game.apex
      const best = apexRecord(profile, week, leg, game.player.finish)
      learn(game, profile.learning)
      const xp = complete(profile, game)
      const saved = save(profile)
      setMode('finish')
      if (best) audio.play('best')
      dialog(
        best ? 'Neue Bestzeit' : 'Etappenziel',
        `<div class="apexResult">${formatTime(game.player.finish)} · +${xp} XP</div>
      <p>${leg ? 'Platz ' + game.position + ' · ' : ''}${game.pads} Turbofelder · ${game.hits} Treffer</p>
      <p>${!saved ? 'Lokaler Speicher voll.' : week !== weekId() ? 'Die Woche ist abgelaufen.' : 'Bestzeiten im Club veröffentlichen.'}</p>
      ${leg < 2 && week === weekId() ? `<button class="strip primary" data-do="apex" data-id="${leg + 1}">Weiter · ${legNames[leg + 1]}</button>` : ''}
      <button class="strip" data-do="club">Apex Club</button><button class="strip" data-do="restart">Noch einmal</button><button class="strip" data-do="home">Hauptmenü</button>`,
        false,
        'Apex · ' + legNames[leg]
      )
      return
    }
    const master = medalRun(profile, game)
    remember(profile, game)
    learn(game, profile.learning)
    const xp = complete(profile, game) + award(profile, game)
    const cr = sponsorReward(profile, game)
    const previous = referenceRun()
    let result
    if (game.daily) {
      const best = !previous || game.player.finish < previous.time
      if (best)
        profile.daily = {
          day: game.daily,
          run: { time: game.player.finish, splits: game.splitTimes, replay: game.replay }
        }
      result = { best, previous: previous?.time, saved: save(profile) }
    } else if (isSpecial(game)) result = { saved: save(profile) }
    else result = record(profile, game)
    if (game.rule === 'storm') {
      result.storm = prize(profile, game)
      result.saved = save(profile)
    }
    result.master = [master, game.levelReward].filter(Boolean).join(' · ')
    result.baseline = previous
    result.cr = cr
    result.xp = xp
    result.profile = profile
    setMode('finish')
    if (result.best) audio.play('best')
    finishScreen(game, result)
  }
}
function settings() {
  overlay = 'settings'
  settingsScreen(profile, mode === 'pause')
}
function back() {
  if (game.photo) {
    game.photo.close()
    return
  }
  if (mode === 'garage' && !overlay && $('#workshop')) {
    $('#done').click()
    return
  }
  if (overlay === 'online') online.cancel()
  if (overlay === 'abilities' || overlay === 'credits') {
    settings()
    return
  }
  if (overlay) {
    overlay = ''
    if (mode === 'pause') pauseScreen(game)
    else closeDialog()
    return
  }
  if (mode === 'pause') resume()
  else if (mode === 'garage' || mode === 'finish') home()
  else if (driving()) pause()
}
let inspecting = false,
  drag = null
function equipPaint() {
  if (profile.workshop.enabled) {
    profile.workshop.colors = paints[preview].slice(1)
    rememberDesign(profile)
  }
  profile.paint = preview
  save(profile)
}
function garage(paint, category, swatch = false) {
  preview = paint
  browsingPaint = swatch && (paint !== profile.paint || profile.workshop.enabled)
  const current = !browsingPaint
  const custom = profile.workshop.enabled
    ? { ...profile.workshop, colors: paints[paint].slice(1) }
    : null
  world.paint(paint, current ? profile.workshop : custom, false)
  const root = $('#garage')
  const scroll = root.scrollTop
  garageScreen(profile, paint, browsingPaint)
  mountShowroom(
    profile,
    {
      commit: () => save(profile),
      refresh: (group) => garage(profile.paint, group),
      launch: () => {
        if (!current) {
          if (!unlocked(profile, paint)) return garage(profile.paint)
          equipPaint()
        }
        start()
      },
      resetView: () => {
        rotation += Math.PI / 2
        inspecting = true
      }
    },
    category
  )
  mountWorkshop(
    profile,
    () => {
      world.paint(profile.paint, profile.workshop, false)
      return save(profile)
    },
    current,
    () => garage(profile.paint)
  )
  root.scrollTop = category ? 0 : scroll
}
function configureView() {
  const supported =
    !!game.online ||
    (!game.free &&
      !game.apex &&
      !game.flux &&
      !game.chase &&
      !game.custom &&
      ['classic', 'squad', 'royale', 'elimination', 'boss', 'team'].includes(game.rule))
  game.autoView = supported && profile.quality === 0
  game.vector = supported && profile.quality === 2
  meterStart = framesShown = 0
  $('#telemetry').hidden = !profile.telemetry
}
let meterStart = 0,
  framesShown = 0
function meter(now) {
  if (!profile.telemetry || mode !== 'race') {
    meterStart = 0
    return
  }
  if (!meterStart) {
    meterStart = now
    framesShown = 0
    return
  }
  framesShown++
  if (now - meterStart < 600) return
  const canvas = $('#game')
  const fps = Math.round((1000 * framesShown) / (now - meterStart))
  $('#telemetry').textContent = [
    fps + ' FPS',
    innerWidth > 680 ? canvas.dataset.renderer : '',
    innerWidth > 680 ? canvas.width + '×' + canvas.height : '',
    game.online && game.ping ? game.ping + ' ms' : ''
  ]
    .filter(Boolean)
    .join(' · ')
  framesShown = 0
  meterStart = now
}
function changeResolution() {
  scale = profile.quality === 3 ? 1.24 : profile.quality === 2 ? 0.64 : 1
  slow = fastTime = 0
  world.resize(scale)
}
function abilities(slot = 0) {
  overlay = 'abilities'
  dialog(
    'Fähigkeiten',
    '<p>Wähle eine Taste und dann ihre Fähigkeit. Alle teilen sich 18 s Abklingzeit.</p><div class="slots">' +
      profile.loadout
        .map(
          (n, i) =>
            `<button data-do="slot" data-id="${i}" aria-pressed="${slot === i}">${i + 1} · ${modules[n]}</button>`
        )
        .join('') +
      '</div>' +
      modules
        .slice(1)
        .map(
          (m, i) =>
            `<button class="power" data-do="assign" data-id="${i + 1}" data-slot="${slot}" aria-pressed="${profile.loadout[slot] === i + 1}"><strong>${m}</strong> ${descriptions[i + 1]}</button>`
        )
        .join('') +
      '<button class="strip primary" data-do="back">Fertig</button>'
  )
  document.querySelectorAll('[data-do=slot]')[slot].focus()
}
let duelInvite = location.hash.startsWith('#duell=') ? location.hash : ''
function launchDuel(ghost) {
  const index = ghost?.index ?? profile.index
  const rebuild = game.practice || game.variant !== index
  game = new Race(index, event, true)
  game.duelTrial = true
  game.duel = ghost
  game.chassis = profile.chassis
  game.wide = profile.wide
  audio.setTrack(game.track.theme, game.track.world)
  if (rebuild) world.setTrack(game)
  start()
}
const views = ['Nah', 'Weit', 'Cockpit']
function action(name, id) {
  if (name === 'follow' && game.spectator) return game.follow?.(id)
  if (name === 'stats' || name === 'claim') {
    overlay = 'stats'
    if (name === 'claim' && dailyBonus(profile)) save(profile)
    dialog('Pilotenpass', stats(profile), true, 'Horizon · ' + profile.sponsor.credits + ' Cr')
    return
  }
  if (name === 'abilities' || name === 'slot') return abilities(name === 'slot' ? id : 0)
  if (name === 'assign' && overlay === 'abilities') {
    const slot = Number($('[data-do=assign]').dataset.slot)
    const ids = profile.loadout,
      other = ids.indexOf(id)
    if (other >= 0) ids[other] = ids[slot]
    ids[slot] = id
    save(profile)
    return abilities(slot)
  }
  if (review) {
    const now = performance.now()
    if (name === 'viewReel') {
      review.view = (review.view + 1) % 3
      $('[data-do=viewReel]').textContent = views[review.view]
    }
    if (name === 'pauseReel') {
      review.toggle(now)
      $('[data-do=pauseReel]').textContent = review.paused ? 'Weiter' : 'Pause'
    }
    if (name === 'rateReel') {
      review.cycle(now)
      $('[data-do=rateReel]').textContent = String(review.rate).replace('.', ',') + '×'
    }
    if (name === 'jumpReel') review.seek(review.position(now) + id * 1000, now)
    if (['back', 'exitReel'].includes(name)) {
      $('#reelTools').remove()
      $('#review').remove()
      review = null
      $('#reelExit').remove()
      $('#modal').hidden = false
      $('#modal [data-do=reel]').focus()
      lastPaint = 0
    }
    return
  }

  if (mode === 'loading' || (game?.photo && name !== 'back')) return
  if (name === 'photo' && mode === 'pause' && !game.online) {
    closeDialog()
    overlay = 'photo'
    photoMode(game, () => {
      overlay = ''
      pauseScreen(game)
    })
    return
  }
  if (name === 'duels' && mode === 'menu') {
    overlay = 'duels'
    duelMenu(profile, dialog, duelInvite, launchDuel)
    return
  }
  if (name === 'duelTrial' && mode === 'menu') {
    launchDuel(null)
    return
  }
  if (name === 'shareDuel' || name === 'copyDuel') {
    const index = mode === 'finish' ? game.variant : profile.index
    const run =
      mode === 'finish' ? { time: game.player.finish, replay: game.replay } : profile.soloRecords[index]
    shareDuel(index, run, name === 'copyDuel')
    return
  }
  if (name === 'practice') {
    if (mode === 'finish') home()
    overlay = 'practice'
    practiceMenu(profile, dialog)
    return
  }
  if (name === 'showLine' && (overlay === 'practice' || mode === 'pause')) {
    profile.showLine = !profile.showLine
    save(profile)
    if (mode === 'pause') {
      game.showLine = profile.showLine
      pauseScreen(game)
    } else practiceMenu(profile, dialog)
    $('[data-do=showLine]').focus()
    return
  }
  if (name === 'duelRematch' && mode === 'finish' && game.practice?.challenge) {
    return launchDuel(game.practice.challenge)
  }
  if (name === 'runSector') {
    const track = game.variant
    const challenge = game.duel || game.practice?.challenge
    game = new PracticeRace(track, id, event)
    game.practice.challenge = challenge
    game.practice.ghost = trainingGhosts.get(game.practice.key)
    game.showLine = profile.showLine
    game.chassis = profile.chassis
    game.wide = profile.wide
    world.setTrack(game)
    start(true)
    return
  }
  if (name === 'twin') {
    const twin = twinRun(profile, profile.index, profile.chassis)
    if (!twin) {
      dialog(
        'Training nötig',
        '<p>Fahre zuerst ein klassisches Rennen oder ein Zeitfahren auf ' +
          game.track.name +
          '. Dein Zwilling lernt dabei aus deiner Spurwahl und deinem Turboeinsatz.</p><button class="strip primary" data-do="start">Training starten</button><button class="strip" data-do="modes">Spielmodi</button>',
        true,
        'KI-Zwilling'
      )
      return
    }
    game = new Race(profile.index, event, true)
    game.twin = twin
    game.chassis = profile.chassis
    game.wide = profile.wide
    start()
    return
  }
  if (name === 'free') {
    game = freeFlight(event)
    game.chassis = profile.chassis
    audio.setTrack(game.track.theme, game.track.world)
    start()
    return
  }
  if (name === 'endless' || name === 'pursuit' || name === 'relay' || name === 'continueRelay') {
    const leg = name === 'continueRelay'
    const endless = name === 'endless' || (leg && game.endless)
    game = makeChase(
      leg || endless ? 'relay' : name,
      leg ? (game.variant + 1) % tracks.length : profile.index,
      event,
      leg ? game : undefined
    )
    game.endless = endless
    game.chassis = profile.chassis
    game.wide = profile.wide
    audio.setTrack(game.track.theme, game.track.world)
    world.setTrack(game)
    start()
    return
  }
  if (name === 'editor' || name === 'editAgain') {
    if (name === 'editAgain') home()
    overlay = 'editor'
    editorScreen(profile, dialog, (g) => {
      game = g
      game.emit = event
      game.chassis = profile.chassis
      game.wide = profile.wide
      audio.setTrack(game.track.theme, game.track.world)
      world.setTrack(game)
      start()
    })
    return
  }
  if (name === 'sound') {
    if (!profile.sound && !profile.music) {
      profile.sound = profile.music = true
      profile.mute = false
    } else profile.mute = !profile.mute
    sound()
    save(profile)
    if (driving()) message(profile.mute ? 'Ton aus' : 'Ton an')
    return
  }
  if (name === 'fullscreen') {
    const res = document.fullscreenElement
      ? document.exitFullscreen?.()
      : document.documentElement.requestFullscreen?.()
    res?.catch(() => {
      $('[data-do=fullscreen]').hidden = true
    })
    return
  }
  if (name === 'back') {
    back()
    return
  }
  if (name === 'pause') {
    pause()
    return
  }
  if (name === 'resume') {
    resume()
    return
  }
  if (name === 'home') {
    home()
    return
  }
  if (name === 'club') {
    if (mode === 'finish') home()
    overlay = 'club'
    openClub(profile, dialog, action)
    return
  }
  if (name === 'apex') {
    const week = weekId()
    game = new Race(itinerary(week)[id], event, id === 0)
    game.apex = { week, leg: id }
    game.armed = id === 2
    game.chassis = profile.chassis
    game.wide = profile.wide
    audio.setTrack(game.track.theme, game.track.world)
    world.setTrack(game)
    start()
    return
  }
  if (name === 'online' || name === 'rocketOnline') {
    overlay = 'online'
    online.open(profile.index, name === 'rocketOnline')
    return
  }
  if (name === 'atlas') {
    overlay = 'atlas'
    atlasScreen(profile)
    return
  }
  if (name === 'pick') {
    selectTrack(id)
    save(profile)
    back()
    return
  }
  if (name === 'contracts') {
    overlay = 'contracts'
    contractsScreen(profile, dialog)
    return
  }
  if (name === 'flux' || name === 'league') {
    if (mode === 'finish') home()
    overlay = 'flux'
    fluxMenu(profile, dialog)
    return
  }
  if (name === 'runFlux' && available(profile.flux, id)) {
    game = new Race(stages[id], event, false)
    game.fluxStage = id
    game.chassis = profile.chassis
    game.wide = profile.wide
    game.reset()
    audio.setTrack(game.track.theme, game.track.world)
    world.setTrack(game)
    start()
    return
  }
  if (name === 'reel' && mode === 'finish' && game.reel?.length) {
    $('#modal').hidden = true
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="review">
      <button data-do="pauseReel">Pause</button>
      <button data-do="jumpReel" data-id="-5" aria-label="5 Sekunden zurück">−5 s</button>
      <input type="range" min="0" step="1" value="0" aria-label="Zeit im Rennen">
      <button data-do="jumpReel" data-id="5" aria-label="5 Sekunden vor">+5 s</button>
      <button data-do="rateReel" title="Wiedergabegeschwindigkeit">1×</button>
      <output aria-live="off"></output></div>
      <div id="reelTools"><select aria-label="Rennmomente"><option value="" disabled selected>Momente</option></select>
        <button data-do="viewReel" title="Kamera wechseln (C)"></button></div>
      <button id="reelExit" aria-label="Wiederholung beenden" data-do="exitReel">Wiederholung beenden ×</button>`
    )
    const seek = $('#review input')
    const duration = Math.floor((game.reel.at(-1).time - game.reel[0].time) * 1000)
    review = new ReviewClock(duration, performance.now())
    review.view = game.cockpit ? 2 : game.wide ? 1 : 0
    $('[data-do=viewReel]').textContent = views[review.view]
    const list = $('#reelTools select')
    list.add(new Option('Start', 0))
    for (const { time, label } of game.highlights) {
      const relative = time - game.reel[0].time
      if (relative < 0) continue
      list.add(
        new Option(
          relative.toFixed(1).replace('.', ',') + ' s · ' + label,
          Math.max(0, Math.round(relative * 1000) - 1200)
        )
      )
    }
    list.onchange = () => {
      review.seek(Number(list.value), performance.now())
      list.selectedIndex = 0
      seek.focus()
    }
    seek.max = duration
    seek.oninput = () => review.seek(Number(seek.value), performance.now())
    $('#reelExit').focus()
    return
  }
  if ((name === 'storm' || name === 'trail') && mode === 'menu') {
    if (name === 'trail' && [0, 1, 2, 3].includes(id)) {
      profile.trail = id
      save(profile)
    }
    overlay = 'storm'
    profile.storm = season(profile.storm)
    const r = standing(profile.storm)
    dialog(
      'Sturmserie',
      `<div id="stormCard"><strong>${r.name} · ${r.points} P</strong>
    <progress max="${r.next || r.points}" value="${r.points}"></progress>
    <small>${r.next ? 'Noch ' + (r.next - r.points) + ' Punkte bis zum Aufstieg' : 'Höchster Rang'} · ${profile.storm.month}</small>
    <p>${chapters[r.level]}</p>
    <small>Turbo-Spur</small><br>${['Serie', 'Polar', 'Solar', 'Orchidee'].map((x, i) => '<button data-do="trail" data-id="' + i + '" aria-pressed="' + (profile.trail === i) + '">' + x + '</button>').join('')}</div>
    <p>Blau gibt Schub, Gold lädt 45 Energie. Mit gedrücktem Turbo kannst du von Gold über die nächste Sperre fliegen. Im Sonnensturm gibt Gold zusätzlich zwei Sekunden Turbo. Schlage deinen Rivalen für 3 Bonuspunkte und durchbrich drei Sperren mit Turbo. Nur die beste Wertung je Strecke zählt. Jeder Aufstieg bringt 150 CR.</p>
    <button class="strip primary" data-do="stormStart">Start · ${tracks[profile.index].name}</button>
    <button class="strip" data-do="atlas">Strecke wählen</button>`,
      true,
      'Solar Rush 10.4 · Saison'
    )
    return
  }
  if (name === 'stormStart') name = 'storm'
  if (name === 'modes') {
    overlay = 'modes'
    modeScreen(profile)
    return
  }
  if (
    [...Object.keys(extraModes), 'boss', 'team', 'elimination', 'squad', 'extreme', 'royale'].includes(
      name
    )
  ) {
    game = new Race(profile.index, event, false)
    game.rule = name
    game.chassis = profile.chassis
    game.wide = profile.wide
    start()
    return
  }
  if (name === 'rocket') {
    overlay = 'brief'
    combatBrief(profile, dialog)
    return
  }
  if (name === 'launchRocket') {
    game = new Race(profile.index, event, false)
    game.armed = true
    game.chassis = profile.chassis
    game.wide = profile.wide
    start()
    return
  }
  if (name === 'daily') {
    overlay = 'daily'
    sprint = dailyRace(event)
    dailyScreen(profile, sprint)
    return
  }
  if (name === 'launchDaily') {
    game = sprint
    game.wide = profile.wide
    audio.setTrack(game.track.theme, game.track.world)
    world.setTrack(game)
    start()
    return
  }
  if (name === 'cup') {
    overlay = 'cup'
    cupScreen(profile)
    return
  }
  if (name === 'career') {
    overlay = 'career'
    careerScreen(profile)
    return
  }
  if (name === 'runCup') {
    if (profile.rounds.length === cupLength) profile.rounds = []
    const solo = profile.solo
    profile.solo = false
    selectTrack(profile.rounds.length)
    profile.solo = solo
    game.cup = true
    start()
    return
  }
  if (name === 'kit') {
    profile.chassis = id
    game.chassis = id
    save(profile)
    garage(preview, undefined, browsingPaint)
    document.querySelector('[data-do=kit][data-id="' + id + '"]').focus({ preventScroll: true })
    return
  }
  if (name === 'camera') {
    const next = profile.cockpit ? 0 : profile.wide ? 2 : 1
    profile.cockpit = game.cockpit = next === 2
    profile.wide = game.wide = next === 1
    save(profile)
    if (overlay === 'settings') {
      settings()
      $('[data-do=camera]').focus({ preventScroll: true })
    } else if (driving()) message(game.cockpit ? 'Cockpit' : game.wide ? 'Weite Kamera' : 'Nahkamera')
    return
  }
  if (name === 'briefing' && mode === 'menu') {
    overlay = 'briefing'
    const touch = navigator.maxTouchPoints > 0
    dialog(
      'Erster Rennlauf',
      `<p>Dein Gleiter gibt automatisch Gas. Weiche den Barrieren aus und lade auf den blauen Feldern Turbo nach.</p>
    <div id="briefing">
    <div>Lenken <b>${touch ? 'Pfeile links' : '← → oder A / D'}</b></div>
    <div>Turbo halten <b>${touch ? 'Blitz rechts' : 'Shift'}</b></div>
    ${touch ? '' : '<div>Driften <b>Leertaste + Lenken</b></div>'}
    <div>Bremsen <b>${touch ? 'Bremse rechts' : '↓ oder S'}</b></div>
    <div>Pause <b>${touch ? 'Ⅱ oben rechts' : 'Esc'}</b></div>
    </div><button class="strip primary" data-do="start">${profile.solo ? 'Zeitfahren' : 'Rennen starten'}</button>`,
      true,
      'Solar Rush · Schnellstart'
    )
    return
  }
  if (name === 'lastTrack' && mode === 'menu' && profile.lastTrack !== null) {
    selectTrack(profile.lastTrack)
    save(profile)
    start()
    return
  }
  if (name === 'start') {
    start()
    return
  }
  if (name === 'restart') {
    if (game.online || (game.cup && mode === 'finish')) return
    start(true)
    return
  }
  if (name === 'advance') {
    if (game.duelTrial) {
      const next = (game.variant + 1) % tracks.length
      selectTrack(next)
      save(profile)
      return launchDuel(null)
    }
    const rule =
      game.rule === 'squad' ? 'squad' : game.armed ? 'launchRocket' : isSpecial(game) ? game.rule : null
    selectTrack(profile.index + 1)
    save(profile)
    if (rule) return action(rule === 'storm' ? 'stormStart' : rule)
    start()
    return
  }
  if (name === 'prev' || name === 'next') {
    if (mode === 'menu' && !overlay) {
      selectTrack(profile.index + (name === 'prev' ? -1 : 1))
      save(profile)
    }
    return
  }
  if (name === 'settings') {
    settings()
    return
  }
  if (name === 'controls') {
    overlay = 'help'
    helpScreen()
    return
  }
  if (name === 'credits') {
    overlay = 'credits'
    creditsScreen()
    return
  }
  if (name === 'skill' && (overlay === 'settings' || overlay === 'brief')) {
    const keys = Object.keys(skills)
    profile.skill = keys[(keys.indexOf(profile.skill) + 1) % keys.length]
    save(profile)
    if (overlay === 'brief') combatBrief(profile, dialog)
    else settings()
    $('#modal [data-do=skill]').focus({ preventScroll: true })
    return
  }
  if (overlay === 'settings') {
    if (name === 'commentator') {
      profile.commentator = !profile.commentator
      if (!profile.commentator) globalThis.speechSynthesis?.cancel()
    }
    if (name === 'sfx' || name === 'music') {
      const key = name === 'music' ? 'music' : 'sound'
      if (profile.mute) {
        profile.sound = profile.music = false
        profile.mute = false
      }
      profile[key] = !profile[key]
      sound()
    }
    if (name === 'solo' && mode === 'menu') {
      profile.solo = !profile.solo
      selectTrack(profile.index)
    }
    if (name === 'calm') game.calm = profile.calm = !profile.calm
    if (name === 'guidance') profile.guidance = !profile.guidance
    if (name === 'telemetry') profile.telemetry = !profile.telemetry
    if (name === 'quality') {
      profile.quality = [1, 3, 0, 2][profile.quality]
      changeResolution()
      if (mode === 'pause') configureView()
    }
    $('#telemetry').hidden = !profile.telemetry
    save(profile)
    settings()
    $('[data-do=' + name + ']')?.focus({ preventScroll: true })
    return
  }
  if (mode === 'garage' && name === 'sponsors') {
    overlay = 'sponsors'
    sponsorScreen(profile, dialog)
    return
  }
  if (mode === 'garage' && overlay === 'sponsors' && ['signSponsor', 'sponsorPaint'].includes(name)) {
    if (sponsorAction(profile, name, id)) {
      save(profile)
      garage(profile.paint)
      if (name === 'signSponsor') sponsorScreen(profile, dialog)
      else {
        closeDialog()
        overlay = ''
      }
    }
    return
  }
  if (name === 'garage') {
    setMode('garage')
    inspecting = world.software || matchMedia('(prefers-reduced-motion: reduce)').matches
    rotation = -0.21
    garage(profile.paint)
    $('#garage').scrollTop = 0
  }
  if (name === 'preview') {
    garage(id, undefined, true)
    $('[data-do=preview][data-id="' + id + '"]').focus({ preventScroll: true })
  }
  if (name === 'equip' && unlocked(profile, preview)) {
    equipPaint()
    home()
  }
}
function keyboard(e) {
  if (review && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.target.tagName === 'SELECT' && e.code !== 'Escape') return
    if (e.code === 'KeyC') {
      if (!e.repeat) action('viewReel')
    } else if (e.code === 'Escape') action('exitReel')
    else if (e.code === 'Space') {
      if (!e.repeat) action('pauseReel')
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
      action('jumpReel', e.code === 'ArrowLeft' ? -5 : 5)
    else return
    e.preventDefault()
    return
  }
  if (
    (['INPUT', 'SELECT'].includes(e.target.tagName) || e.target.closest?.('#workshop')) &&
    e.code !== 'Escape'
  )
    return
  if (e.ctrlKey || e.metaKey || e.altKey || mode === 'loading') return
  audio.unlock()
  if (e.repeat) return
  let name
  if (e.code === 'KeyM') name = 'sound'
  if (e.code === 'KeyF') name = 'fullscreen'
  if (e.code === 'Escape') name = 'back'
  if (!overlay) {
    if (game.spectator && driving() && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      return action('follow', e.code === 'ArrowLeft' ? -1 : 1)
    }
    if (e.code === 'KeyC' && driving()) name = 'camera'
    if (e.code === 'KeyP') name = driving() ? 'pause' : 'resume'
    if (e.code === 'KeyR' && (driving() || mode === 'pause' || mode === 'finish')) name = 'restart'
    if (mode === 'menu') {
      if (e.code === 'ArrowLeft') name = 'prev'
      if (e.code === 'ArrowRight') name = 'next'
      if ((e.code === 'Enter' || e.code === 'Space') && e.target.tagName !== 'BUTTON') name = 'start'
    }
    if (mode === 'garage' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault()
      const dir = e.code === 'ArrowLeft' ? -1 : 1
      if (e.target.closest?.('.swatches')) action('preview', (preview + dir + 6) % 6)
      else {
        const vehicles = [...$$('#vehicleList button')]
        if (!vehicles.length) return
        let i = vehicles.findIndex((b) => b === document.activeElement)
        if (i < 0) i = vehicles.findIndex((b) => b.getAttribute('aria-pressed') === 'true')
        const next = vehicles[i === -1 ? 0 : (i + dir + vehicles.length) % vehicles.length]
        next.focus({ preventScroll: true })
        next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      return
    }
  }
  if (name) {
    e.preventDefault()
    audio.play('click')
    action(name)
  }
}
function bind() {
  input = setupInput(action, driving)
  const canvas = $('#game')
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'garage' || overlay || e.button !== 0 || drag) return
    drag = { id: e.pointerId, x: e.clientX, angle: rotation }
    canvas.setPointerCapture(e.pointerId)
    inspecting = true
  })
  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'garage' && drag?.id === e.pointerId)
      rotation =
        drag.angle + ((e.clientX - drag.x) * Math.PI * 2) / Math.max(260, canvas.clientWidth * 0.52)
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = null
  })
  addEventListener('pointerdown', () => audio.unlock(), { passive: true })
  addEventListener('keydown', keyboard)
  addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]')
    if (b) {
      audio.unlock()
      action(b.dataset.do, Number(b.dataset.id))
      audio.play('click')
    } else if (e.target === $('#modal') && mode !== 'finish') back()
  })
  addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse' && e.target.matches('button')) audio.play('hover')
  })
  addEventListener('blur', () => {
    input.reset()
    pause(true)
  })
  document.addEventListener('visibilitychange', () => {
    lastFrame = 0
    if (document.hidden) {
      if (review && !review.paused) action('pauseReel')
      input.reset()
      pause(true)
      audio.ctx?.suspend().catch(() => {})
    } else if (audio.ctx && !profile.mute) audio.unlock()
  })
  addEventListener('pagehide', (e) => {
    if (!e.persisted) audio.dispose()
  })
  document.addEventListener('fullscreenchange', () => {
    const button = $('[data-do=fullscreen]')
    button.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
    button.title = (document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild') + ' (F)'
  })
  if (!document.fullscreenEnabled) $('[data-do=fullscreen]').hidden = true
  if (navigator.maxTouchPoints > 0) document.body.classList.add('touch')
}
function hud() {
  const pilotState = game.player
  paintGuide(controls.guide, game, profile.guidance && mode === 'race' && game.time >= 0.65)
  const syncing = !!(
    game.online &&
    !game.spectator &&
    (game.reconnecting || (game.lastSync && performance.now() - game.lastSync > 1600))
  )
  paintFlanks(controls.flanks, game, profile.guidance && mode === 'race' && !syncing)
  controls.lap.classList.toggle('unstable', syncing)
  for (let i = 0; i < 3; i++) {
    const b = controls.modules[i]
    const id = profile.loadout[i]
    if (b.dataset.power !== String(id)) {
      b.dataset.power = id
      b.lastChild.textContent = modules[id]
      b.title = descriptions[id]
    }
    const ticks = pilotState.power === id ? pilotState.duration : 0
    const label = ticks
      ? (ticks / 120).toFixed(1) + 's'
      : pilotState.cooldown
        ? Math.ceil(pilotState.cooldown / 120) + 's'
        : String(i + 1)
    if (b.firstElementChild.textContent !== label) b.firstElementChild.textContent = label
    b.classList.toggle('active', !!ticks)
    b.classList.toggle('wait', !!pilotState.cooldown && !ticks)
  }
  const r = game.player
  const pos = game.duel
    ? 'Duell'
    : game.practice
      ? 'S' + game.practice.sector
      : game.free
        ? game.found.size + ' / 12'
        : game.rule === 'stunt'
          ? 'Stunt'
          : game.chase
            ? game.pursuit
              ? 'Flucht'
              : 'Staffel'
            : game.twin
              ? 'Zwilling'
              : game.online?.players.length === 1
                ? 'Ranglauf'
                : game.solo && !game.online
                  ? game.ghost
                    ? 'Geist'
                    : 'Solo'
                  : game.position +
                    '<i> / ' +
                    (game.online?.players.length || game.field.length) +
                    '</i>'
  if (controls.pos.dataset.value !== pos) {
    controls.pos.innerHTML = pos
    controls.pos.dataset.value = pos
  }
  if (game.practice && !game.ghost) {
    controls.lap.classList.add('pace')
    controls.lap.textContent = Math.max(0, Math.ceil(game.practice.end - r.s)) + ' m'
  }
  if (game.ghost && mode === 'race' && game.time > 0.65 && !game.online) {
    const at = ghostTime(game.ghost, r.s, game.ghostFinish, game.practice?.end ?? game.track.length)
    if (at !== null) {
      const delta = Math.round((game.time - at) * 100) / 100
      const label =
        (delta > 0 ? '+' : delta < 0 ? '−' : '±') + Math.abs(delta).toFixed(2).replace('.', ',') + ' s'
      if (controls.lap.textContent !== label) controls.lap.textContent = label
      controls.lap.classList.add('pace')
      controls.lap.classList.toggle('trailing', delta > 0)
    }
  }
  if (game.free) $('#lapInfo').textContent = 'Nova City · ' + Math.round(game.y) + ' m Höhe'
  if (game.chase) $('#lapInfo').textContent = chaseStatus(game)
  if (game.flux) {
    fluxHud($('#fluxHud'), game)
    const rival = game.enemies[0],
      gap = Math.round(r.s - rival.s)
    $('#lapInfo').textContent = rival.finish
      ? rival.name + ' im Ziel'
      : rival.name + ' · ' + (gap > 0 ? '+' : '') + gap + ' m'
  }
  if (game.online?.squad) {
    const side = game.player.team || 0
    $('#lapInfo').textContent =
      (side ? 'Cyan ' : 'Gold ') +
      game.online.totals[side] +
      ' : ' +
      game.online.totals[1 - side] +
      (side ? ' Gold' : ' Cyan')
  } else if (game.online && (!game.armed || game.spectator))
    controls.lap.textContent = game.spectator
      ? 'Zuschauer · ' + (game.transport ? game.transport + ' · ' : '') + game.track.name
      : (game.transport || 'Online') +
        ' · ' +
        (game.ping ? game.ping + ' ms' : '…') +
        ' · ' +
        game.online.code
  if (game.armed) combatHud(game)
  if (isSpecial(game) && game.rule !== 'classic') {
    $('#lapInfo').textContent = modeStatus(game)
    const dots = $('#radar').children
    for (let i = 0; i < dots.length; i++) dots[i].hidden = i >= game.field.length
  }
  if (syncing) controls.lap.textContent = 'Verbinde erneut …'
  if (!game.solo || game.online)
    for (const [i, pilot] of game.field.entries()) {
      const dot = controls.dots[i]
      dot.style.visibility = i && (pilot.cloak || pilot.out) ? 'hidden' : ''
      if ((game.rule === 'team' || game.rule === 'squad' || game.online?.squad) && i > 0)
        dot.style.background = pilot.team ? '#50f9ff' : '#ffbd50'
      dot.style.left = 100 * clamp(pilot.s / game.track.length, 0, 1) + '%'
    }
  const cue = paintSlide(controls.meter, controls.drift, r)
  if (cue && mode === 'race' && !game.spectator) audio.play(cue)
  controls.drift.hidden = !!game.free
  controls.speed.textContent = Math.round(r.v * 3.6)
  controls.hit.style.opacity = r.impact * 2
  controls.time.textContent = game.time ? formatTime(game.time) : '00:00,000'
  controls.progress.style.transform =
    'scaleX(' +
    (game.free
      ? game.found.size / 12
      : game.practice
        ? clamp((r.s - game.practice.start) / game.practice.length, 0, 1)
        : Math.min(r.s / game.track.length, 1)) +
    ')'
  controls.energy.style.transform = 'scaleX(' + game.energy / 100 + ')'
  controls.power.classList.toggle('charging', r.boost)
  const numeral =
    mode === 'countdown'
      ? String(Math.max(1, Math.min(game.online ? 5 : 3, Math.ceil(count))))
      : game.time < 0.65
        ? 'Los!'
        : ''
  if (controls.count.textContent !== numeral) {
    controls.count.textContent = numeral
    if (mode === 'countdown') audio.play('count')
    if (numeral)
      controls.count.animate(
        [{ transform: 'translate(-50%,-50%) scale(1.42)' }, { transform: 'translate(-50%,-50%)' }],
        230
      )
  }
  if (time > noticeUntil) {
    const next = game.track.stunts?.find((a) => a.s >= r.s && a.s - r.s < 155)
    controls.notice.textContent = game.free
      ? compass(game)
      : next
        ? (next.type === 'loop' ? 'Looping' : 'Sprung') +
          ' · ' +
          Math.ceil((next.s - r.s) / 10) * 10 +
          ' m'
        : game.draft > 0.72
          ? 'Windschatten'
          : ''
    controls.notice.className = 'gain'
  }
}

function frame(now, simulationOnly = false) {
  now = Math.max(lastFrame, now)
  if (review) {
    const elapsed = review.position(now)
    const canvas = $('#game')
    if (
      review.paused &&
      review.rendered === elapsed &&
      review.lastView === review.view &&
      review.width === canvas.width &&
      review.height === canvas.height
    ) {
      requestAnimationFrame(frame)
      return
    }
    const clip = playback(game, elapsed / 1000)
    if (clip) {
      const seek = $('#review input')
      seek.value = elapsed
      const seconds = (ms) => (ms / 1000).toFixed(1).replace('.', ',')
      $('#review output').textContent = seconds(elapsed) + ' / ' + seconds(seek.max) + ' s'
      review.rendered = elapsed
      review.lastView = review.view
      review.width = canvas.width
      review.height = canvas.height
      clip.cockpit = review.view === 2
      clip.wide = review.view === 1
      world.render(clip, clip.time, 0, false, 0, clip.player.boost ? 1 : 0)
      requestAnimationFrame(frame)
      return
    }
    action('exitReel')
  }
  const cmd = input.read()
  const triggered = (cmd.fire ? 1 : 0) | (cmd.shield ? 2 : 0) | (cmd.module ? 4 : 0)
  if (triggered & ~lastInput) lastHud = -Infinity
  lastInput = triggered
  if (cmd.module) cmd.module = profile.loadout[cmd.module - 1]
  const dt = lastFrame ? clamp((now - lastFrame) * 0.001, 0, 0.18) : 0
  lastFrame = now
  const frozen = mode === 'pause' || mode === 'finish'
  if (!frozen) time += dt
  if (mode === 'garage' && !inspecting && !overlay) rotation += dt * 0.35
  if (mode === 'countdown') {
    input.consume()
    count = game.online ? (game.online.at - performance.now()) / 1000 : count - dt
    const u = clamp((count - 1.82) / 1.33, 0, 1)
    menu = u * u * (3 - 2 * u)
    if (count <= 0) {
      mode = 'race'
      document.body.dataset.mode = mode
      audio.setMode(mode)
      audio.play('go')
      commentary(profile, game, 'go')
      carry = -count
    }
  } else if (mode === 'race') carry += dt
  if (mode === 'race') {
    if (game.spectator) {
      carry = 0
      game.time = Math.max(0, (performance.now() - game.online.at) / 1000)
    } else if (game.online) carry = clamp((performance.now() - game.online.at) / 1000 - game.time, 0, 5)
    while (carry >= STEP && mode === 'race' && !game.player.finish) {
      if (!game.online && !game.free && !game.practice) observe(game, cmd)
      capture(game)
      game.step(STEP, game.online ? online.step(cmd) : cmd)
      if (game.armed && !game.online && mode === 'race') tickCombat(game, STEP, cmd)
      cmd.module = 0
      input.consume()
      if (!game.free) sampleReplay(game)
      carry -= STEP
    }
    if (game.online) online.update(dt)
    const air =
      !game.free &&
      game.track.stunts.some(
        (a) =>
          a.type === 'jump' &&
          game.player.s > a.s + a.length * 0.18 &&
          game.player.s < a.s + a.length * 0.82
      )
    if (game.airborne !== air) {
      audio.play(air ? 'jump' : 'land')
      game.airborne = air
    }
    turbo += ((game.player.boost ? 1 : 0) - turbo) * (1 - Math.exp(-dt * 8))
    audio.update(
      game.player.v / 134,
      game.player.boost,
      cmd.steer,
      game.free ? 0 : game.player.s / game.track.length,
      game
    )
    if (!game.vector && profile.quality === 0 && game.time > 0.5) {
      slow = scale <= 0.64 ? 0 : Math.max(0, slow + (dt > 0.021 ? 1 : -0.65))
      fastTime = dt < 0.018 && scale < 1 ? fastTime + dt : Math.max(0, fastTime - dt * 4)
      if ((slow > 10 && scale > 0.64) || fastTime > 3) {
        scale = fastTime > 3 ? Math.min(1, scale + 0.1) : Math.max(0.64, scale - 0.12)
        fastTime = 0
        world.resize(scale)
        slow = 0
      }
    }
  }
  if (simulationOnly) return
  if (mode === 'race') game.report?.frame(now)
  meter(now)
  // The clock still uses simulation time. Group DOM updates between paints.
  if (driving() && now - lastHud >= (game.vector ? 45 : 30)) {
    hud()
    lastHud = now
  }
  // Keep controllers responsive on menus without redrawing a frozen scene.
  if (
    !(mode === 'menu' && overlay === 'online') &&
    (game.photo || driving() || now - lastPaint > (frozen || overlay ? 450 : 32) || lastPaint === 0)
  ) {
    world.render(game, time, menu, mode === 'garage', rotation, turbo)
    lastPaint = now
  }
  requestAnimationFrame(frame)
}

async function boot() {
  $$('[data-i]').forEach((el) => (el.innerHTML = icon(el.dataset.i)))
  for (const name of ['speed', 'pos', 'hit', 'time', 'energy', 'progress', 'power', 'notice', 'count']) {
    const selector = {
      speed: '#speed strong',
      energy: '#energy i',
      progress: '#progress i',
      count: '#countdown'
    }[name]
    controls[name] = $(selector || '#' + name)
  }
  controls.drift = $('[data-hold=drift]')
  controls.meter = $('#slideMeter')
  controls.flanks = $('#flanks')
  controls.guide = $('#lineGuide')
  controls.lap = $('#lapInfo')
  controls.dots = $('#radar').children
  controls.modules = $('#modules').children
  world = await createWorld($('#game'))
  bind()
  sound()
  changeResolution()
  selectTrack(profile.index)
  home()
  // A room link opens straight onto the invitation. Defer the 3D menu
  // shader compilation until the pilot actually visits the menu.
  const invited = /^[A-Z2-9]{6}$/.test(new URL(location.href).searchParams.get('room') || '')
  if (!invited) world.render(game, 0, 1)
  show('#loading', false)
  document.body.dataset.ready = 'true'
  if (invited) action('online')
  else if (duelInvite) action('duels')
  addEventListener('hashchange', () => {
    duelInvite = location.hash.startsWith('#duell=') ? location.hash : ''
    if (duelInvite && mode === 'menu' && (!overlay || overlay === 'duels')) action('duels')
  })
  requestAnimationFrame(frame)
}
boot().catch((error) => {
  console.error(error)
  $('#loading p').textContent =
    'Spiel konnte nicht starten. Bitte aktiviere WebGL 2 und die Grafikbeschleunigung im Browser.'
})
