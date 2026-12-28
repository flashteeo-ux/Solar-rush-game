import { readTraining } from './practice.js'
import { readFavoriteTracks } from './atlas.js'
import { lock, logbook } from './progress.js'
import { mastery } from './masters.js'
import { readLoadout } from './modules.js'
import { season } from './storm.js'
import { improveSectors, readSectors } from './sector.js'
import { readFlux } from './flux.js'
import { apexSave } from './apex.js'
import { readSponsor } from './sponsor.js'
import { readTwin } from './twin.js'
import { readCareer } from './career.js'
import { readWorkshop, readCollection } from './workshop.js'
import { readLearning } from './ai.js'
import { pilots } from './cup.js'
import { readSeason } from './cup.js'
import { validReplay } from './replay.js'
import { tracks } from './course.js'

const key = 'solar-rush-profile-1'
const inRange = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
const validTime = (t) => Number.isFinite(t) && t > 0 && t < 3600

export const formatTime = (t) => {
  if (!validTime(t)) return '––:––,–––'
  const ms = Math.round(t * 1000)
  const pad = (n, len = 2) => String(n).padStart(len, '0')
  return pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60) + ',' + pad(ms % 1000, 3)
}

function validatedRun(run) {
  if (!validTime(run?.time) || !Array.isArray(run.splits) || run.splits.length !== 3) return null
  const { time, splits } = run
  if (!splits.every((t, i) => validTime(t) && t < time && (i === 0 || splits[i - 1] < t))) return null
  const result = { time, splits: [...splits] }
  if (validReplay(run.replay, time)) result.replay = [...run.replay]
  return result
}

export function unlocked(profile, paint) {
  return (
    inRange(paint, 5) && (paint < 2 || (profile.places[paint - 2] > 0 && profile.places[paint - 2] <= 3))
  )
}

export function loadProfile() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(key))
  } catch {}
  return validateProfile(saved)
}
export function validateProfile(saved) {
  if (!saved || typeof saved !== 'object') saved = {}
  // Repair each slot independently. Older saves have only the race table.
  const readRuns = (slots) =>
    tracks.map((_, i) => (Array.isArray(slots) ? validatedRun(slots[i]) : null))
  const profile = {
    ...readSeason(saved),
    loadout: readLoadout(saved.loadout),
    storm: season(saved.storm, tracks.length),
    trail: [1, 2, 3].includes(saved.trail) ? saved.trail : 0,
    training: readTraining(saved.training),
    showLine: saved.showLine !== false,
    favoriteTracks: readFavoriteTracks(saved.favoriteTracks),
    lastTrack: inRange(saved.lastTrack, tracks.length - 1) ? saved.lastTrack : null,
    flux: readFlux(saved.flux),
    apex: apexSave(saved.apex),
    skill: ['rookie', 'sport', 'elite'].includes(saved.skill)
      ? saved.skill
      : saved.starts
        ? 'sport'
        : 'rookie',
    logbook: logbook(saved.logbook),
    sponsor: readSponsor(saved.sponsor),
    career: readCareer(saved.career),
    twin: readTwin(saved.twin),
    mastery: mastery(saved.mastery),
    commentator: saved.commentator === true,
    workshop: readWorkshop(saved.workshop),
    calm:
      typeof saved.calm === 'boolean'
        ? saved.calm
        : !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    cockpit: saved.cockpit === true,
    learning: readLearning(saved.learning),
    daily: Number.isInteger(saved.daily?.day)
      ? { day: saved.daily.day, run: validatedRun(saved.daily.run) }
      : null,
    index: saved.index === undefined ? 4 : inRange(saved.index, tracks.length - 1) ? saved.index : 0,
    guidance: saved.guidance !== false,
    telemetry: saved.telemetry === true,
    quality: inRange(saved.quality, 3) ? saved.quality : 0,
    sound: true,
    music: true,
    mute: false,
    solo: false,
    records: readRuns(saved.records),
    soloRecords: readRuns(saved.soloRecords),
    places: tracks.map((_, i) =>
      Array.isArray(saved.places) && inRange(saved.places[i], pilots.length) ? saved.places[i] : 0
    )
  }
  for (const k of ['sound', 'music', 'mute', 'solo']) {
    if (typeof saved[k] === 'boolean') profile[k] = saved[k]
  }
  profile.raceSectors = profile.records.map((r, i) => readSectors(saved.raceSectors?.[i], r))
  profile.soloSectors = profile.soloRecords.map((r, i) => readSectors(saved.soloSectors?.[i], r))
  profile.paint = unlocked(profile, saved.paint) ? saved.paint : 0
  if (lock(profile.logbook, profile.workshop.airframe)) profile.workshop.airframe = 0
  if (profile.workshop.pigment === 2 && profile.mastery[profile.workshop.airframe].length < 5)
    profile.workshop.pigment = 0
  readCollection(profile, saved)
  return profile
}

export function save(profile) {
  try {
    localStorage.setItem(key, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}

export function getRecord(profile, index = profile.index) {
  return (profile.solo ? profile.soloRecords : profile.records)?.[index] ?? null
}

export function record(profile, race) {
  const v = race.variant
  const table = race.solo ? profile.soloRecords : profile.records
  const previous = table[v]?.time
  const run = validatedRun({
    time: race.player.finish,
    splits: race.splitTimes,
    replay: race.solo ? race.replay : null
  })
  if (
    race.practice ||
    !inRange(v, tracks.length - 1) ||
    !run ||
    !inRange(race.position - 1, pilots.length - 1)
  ) {
    return { previous, best: false, prize: false, saved: false }
  }
  const best = !previous || run.time < previous
  const prize = v < 4 && !race.solo && race.position <= 3 && !unlocked(profile, v + 2)
  const sectors = race.solo ? profile.soloSectors : profile.raceSectors
  sectors[v] = improveSectors(sectors[v], run)
  if (best) table[v] = run
  if (!race.solo && (!profile.places[v] || race.position < profile.places[v]))
    profile.places[v] = race.position
  const saved = save(profile)
  return { previous, best, prize, saved }
}
