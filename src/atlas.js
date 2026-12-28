import { tracks } from './course.js'

export function readFavoriteTracks(saved) {
  if (!Array.isArray(saved)) return []
  return [...new Set(saved.filter((id) => Number.isInteger(id) && id >= 0 && id < tracks.length))]
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

const names = tracks.map((t) => normalize(t.name))

export function matchingTracks({ search, world, difficulty, type }, profile) {
  const query = normalize(search)
  const number = /^#?\d+$/.test(query) ? Number(query.replace('#', '')) : null
  const matches = []
  tracks.forEach((track, i) => {
    if (world >= 0 && track.world !== world) return
    if (difficulty >= 0 && track.difficulty !== difficulty) return
    if (number !== null ? number !== i + 1 : !names[i].includes(query)) return
    if (type === 'open' && profile.stars[i] === 7) return
    if (type === 'favorites' && !profile.favoriteTracks.includes(i)) return
    if ((type === 'loop' || type === 'jump') && !track.stunts.some((s) => s.type === type)) return
    matches.push(i)
  })
  return matches
}
