// Each stunt begins and ends on a flat straight. The rendering layer carries
// this centreline around a vertical loop or across a gap. Progress s, in
// metres, remains monotone even on the inverted part of a loop.
const loop = (s, length) => ({ type: 'loop', s, length })
const jump = (s, length) => ({ type: 'jump', s, length })
const paths = []
function track(name, theme, difficulty, length, seed, stunts = [], path = [], relief = 1) {
  const level = ['Leicht', 'Mittel', 'Schwer', 'Profi'][difficulty]
  paths.push({ path, relief })
  return { name, level, length, seed, theme, difficulty, stunts }
}

// One path per stretch between stunts. Signed controls are lateral
// offsets in ten-metre units. Repeated offsets mean a long sweeping bend,
// alternating offsets a slalom. Relief inverts or amplifies the crests.
export const tracks = [
  track('Sol Canyon', 0, 0, 3600, 33),
  track('Neon Rift', 1, 1, 4400, 36),
  track('Helio Peaks', 2, 2, 5200, 39),
  track('Neon Harbor', 3, 3, 4800, 45),

  // Flight school. The loop at Velocity Bay is visible from the grid.
  track(
    'Velocity Bay',
    3,
    0,
    3600,
    83,
    [loop(300, 520), jump(2160, 190)],
    [[], [3, 5, 2, -3, -4, 2], [-4, 2, 4, -1, -3, 2]],
    0.7
  ),
  track(
    'Ember Dunes',
    0,
    0,
    3900,
    98,
    [jump(1060, 160), jump(2550, 180)],
    [
      [-2, -4, 1, 4],
      [3, 3, -3, 2, -4, -3],
      [3, -4, -4, 2, 4]
    ],
    1.5
  ),
  track(
    'Prism Gate',
    1,
    1,
    4200,
    107,
    [loop(1390, 480), jump(2990, 180)],
    [
      [3, -3, 2, 5, 2, -3],
      [-3, -5, -3, 3, -1],
      [4, 2, -4, 3, -3]
    ],
    -0.9
  ),
  track(
    'Cloud Atlas',
    2,
    1,
    4600,
    124,
    [jump(720, 200), loop(1990, 580), jump(3720, 210)],
    [
      [-4, 1],
      [2, 4, -4, 2, 2],
      [-4, 3, 4, -2, -4],
      [3, -3]
    ],
    1.75
  ),

  // The second technical sector places stunts at the ends of fast chicanes.
  track(
    'Copper Mesa',
    0,
    1,
    4400,
    151,
    [loop(900, 540), loop(2820, 560)],
    [
      [4, 1, -4],
      [-4, -5, 2, 4, -2, 3, -1],
      [4, -3, 2, -3]
    ],
    1.25
  ),
  track(
    'Polar Drift',
    2,
    2,
    5000,
    168,
    [jump(1460, 210), jump(2690, 180), jump(3930, 200)],
    [
      [4, 5, 0, -5, 0, 5, 2, -3],
      [4, 0, -5, 4],
      [-5, 2, -3, 4],
      [3, -2, -4]
    ],
    -1.5
  ),
  track(
    'Rain District',
    3,
    2,
    4700,
    175,
    [jump(830, 160), loop(2260, 500), jump(3530, 150)],
    [
      [-3, 4, -3],
      [4, -4, 4, -4, 4, -4],
      [3, -2],
      [-3, -5, 2, -3, 4]
    ],
    0.5
  ),
  track(
    'Ion Depths',
    1,
    2,
    5300,
    197,
    [loop(700, 510), jump(2420, 200), loop(3790, 550)],
    [
      [4, -1],
      [-3, 3, 5, -4, 2, -4],
      [4, 2, -2, 5, -4, 2],
      [-4, 3, 4, -2]
    ],
    -1.6
  ),

  // Summit. The high passes contrast with low, wide routes through the plains.
  track(
    'Cobalt Pass',
    2,
    1,
    4900,
    206,
    [jump(1260, 210), loop(3370, 560)],
    [
      [3, -1, -4, -4, 2, 4],
      [-5, -4, -1, 5, 3, -3, 2, 5, -3, -4],
      [3, -4, 2, -3]
    ],
    1.8
  ),
  track(
    'Mirage Run',
    0,
    2,
    5100,
    225,
    [jump(640, 170), jump(1620, 200), jump(2940, 200), jump(4210, 190)],
    [
      [2, -3],
      [3, -2, 3],
      [-4, -3, 5, -3, 4],
      [3, -4, 4, -4, 2],
      [4, -2]
    ],
    0.7
  ),
  track(
    'Jade Rift',
    1,
    2,
    5500,
    242,
    [loop(1500, 520), loop(2950, 480), jump(4680, 160)],
    [
      [5, -4, -5, 1, 4, -5, -3, 3],
      [4, -4, 2, -2],
      [-3, 3, 4, -3, -5, 4],
      [3, -3]
    ],
    -1.25
  ),
  track(
    'Solaris City',
    3,
    3,
    5800,
    269,
    [loop(500, 500), jump(2150, 170), loop(3530, 550), jump(4900, 170)],
    [[1], [-4, 5, -4, 4, -5, 3], [4, -5, -4, 4, -3, 4], [-2, 4, -3], [3, -4]],
    0.9
  ),

  // Endurance. A softer first corner gives way to tighter slaloms.
  track(
    'Titan Gorge',
    1,
    2,
    5600,
    287,
    [jump(1380, 200), loop(3000, 580), loop(4490, 490)],
    [
      [-4, -4, 1, 5, -3, 2, 4],
      [4, -3, 1, -5, 3, -4, 4],
      [-3, 5, -4, 2],
      [-3, 3]
    ],
    -1.7
  ),
  track(
    'Silver Peak',
    2,
    2,
    5900,
    302,
    [loop(960, 560), jump(2450, 210), jump(3510, 180), loop(4620, 550)],
    [
      [4, 4, -2, 1],
      [-3, 3, -3, 4],
      [3, -5, 3],
      [-4, 3, 4, -4],
      [-3, 4]
    ],
    1.6
  ),
  track(
    'Binary Port',
    3,
    3,
    6000,
    317,
    [loop(930, 510), loop(2320, 510), loop(3780, 510), loop(5150, 510)],
    [[3, -4, 3, -3], [-3, 4, -4, 3], [5, -5, 4, -4], [-4, 4, -4], []],
    0.7
  ),
  track(
    'Crater Lake',
    0,
    3,
    6200,
    338,
    [jump(1210, 200), loop(2840, 560), jump(4520, 190), jump(5460, 210)],
    [[-3, 4, -4, 4, -4, 3], [5, 2, -5, 1, 4, -4, 5, -1], [3, -4, 3, -5, 4], [-4, 3], [2]],
    -1.4
  ),

  // Masters. Rhythms switch between broad sweeps and quick left-right pairs.
  track(
    'Obsidian Sky',
    2,
    3,
    6300,
    351,
    [jump(820, 210), loop(1980, 580), jump(3490, 210), loop(4830, 560)],
    [
      [3, -3, 4],
      [-5, 5, -3, 3],
      [4, -4, 4, -5],
      [-4, 2, 4, -5, 4, -4],
      [5, -3, 4, -2]
    ],
    -1.8
  ),
  track(
    'Helix Prime',
    1,
    3,
    6600,
    373,
    [loop(660, 500), loop(2030, 520), loop(3420, 550), loop(4850, 580), jump(6160, 170)],
    [[-2, 3], [4, -4, 3, -2], [-4, 4, -5], [4, -5, 4, -3], [-3, 3], []],
    1.3
  ),
  track(
    'Inferno Ridge',
    0,
    3,
    6900,
    389,
    [jump(880, 190), jump(2040, 200), loop(3160, 480), jump(4510, 210), loop(5690, 530)],
    [
      [3, -4, 4],
      [-5, 4, -3, 5],
      [4, -3, 5, -4],
      [-3, 5, -4, 3],
      [-4, 4, -5, 4],
      [3, -3]
    ],
    1.45
  ),
  track(
    'Zenith Zero',
    3,
    3,
    7700,
    409,
    [
      loop(500, 520),
      jump(1870, 200),
      loop(3000, 550),
      loop(4490, 500),
      jump(5890, 210),
      loop(6810, 480)
    ],
    [[-1], [4, -5, 4], [-4, 5, -4, 4], [4, -4, 5, -5], [-4, 4, -4, 3], [3, -3], []],
    1.05
  )
]

// The indices are part of the campaign save data and score server protocol.
// Append new tracks only after the original 24.
export const worlds = [
  'Sol-System',
  'Aurora',
  'Zenit',
  'Mondbasis',
  'Korallenmeer',
  'Vulkankette',
  'Polarlicht',
  'Orbitalring',
  'Kupferwüste',
  'Kristalltiefen',
  'Megapolis',
  'Sternentor'
]

// Route score: each letter describes a sector ending in a jump (lower case)
// or inversion (upper case), except the final run to the finish line.
// A = apex, B = double bend, C = chicane, D = downhill, E = esses,
// F = fast slalom, G = long glide, H = hairpin, I = short approach.
const bends = {
  a: [2, 5, 4, -1],
  b: [-3, -4, -3, 1, 5, 4, 2],
  c: [-2, 4, -4, 3, 1],
  d: [3, -2, -4, -1, 3, 2],
  e: [-4, 1, 4, 0, -5, -2, 3],
  f: [4, -4, 4, -4, 4, -4],
  g: [1, 3, 4, 5, 4, 3, -1, -3, -4],
  h: [5, 5, -5, -5, 3],
  i: [-2, 3]
}

// Each world has its own dominant theme, vertical relief and corner cadence.
// Within a sector the spline mirrors or stretches to keep turns distinct.
const stages = [
  [
    2,
    0.7,
    153,
    [
      ['Luna Dock', 0, 'iag'],
      ['Tycho Rim', 0, 'gIa'],
      ['Sea of Dust', 1, 'bagd'],
      ['Apollo Run', 1, 'AdIa'],
      ['Moonfall', 2, 'gBcI'],
      ['Umbra Crater', 2, 'IGdhi'],
      ['Mare Nox', 3, 'iChEg'],
      ['Dark Orbit', 3, 'ADiIB']
    ]
  ],
  [
    1,
    -1.25,
    143,
    [
      ['Coral Key', 0, 'agb'],
      ['Reef Line', 0, 'bAi'],
      ['Tidal Pool', 1, 'aDba'],
      ['Blue Hole', 1, 'IBcd'],
      ['Manta Dive', 2, 'dgAc'],
      ['Deep Current', 2, 'bEhb'],
      ['Riptide', 3, 'HeCdi'],
      ['Abyssal Rift', 3, 'iFiDHi']
    ]
  ],
  [
    0,
    1.65,
    129,
    [
      ['Cinder Rail', 0, 'bdi'],
      ['Lava Tube', 1, 'Bca'],
      ['Ember Crown', 1, 'abDe'],
      ['Magma Vein', 1, 'cAeC'],
      ['Ashfall', 2, 'HdaH'],
      ['Caldera', 2, 'EdBhi'],
      ['Firestorm', 3, 'CfCei'],
      ['Rupture', 3, 'dHIhiF']
    ]
  ],
  [
    2,
    -1.8,
    134,
    [
      ['Frost Gate', 0, 'aBa'],
      ['White Sands', 0, 'gda'],
      ['Ice Arch', 1, 'Dgb'],
      ['Glacier Run', 1, 'Eaab'],
      ['Aurora Bay', 2, 'aIgH'],
      ['Arctic Gale', 2, 'fCcId'],
      ['Winter Halo', 3, 'HhFai'],
      ['Zero Kelvin', 3, 'DiEiIH']
    ]
  ],
  [
    3,
    0.45,
    138,
    [
      ['Sky Station', 0, 'Aag'],
      ['Relay One', 1, 'IbaB'],
      ['Gravity Well', 1, 'gAiD'],
      ['Dock Seven', 2, 'BCea'],
      ['Star Bridge', 2, 'CiGf'],
      ['Halo Array', 2, 'IIbHa'],
      ['Singularity', 3, 'eIHeI'],
      ['Orbital Lock', 3, 'ICAIDi']
    ]
  ],
  [
    0,
    1.2,
    149,
    [
      ['Dune Light', 0, 'aga'],
      ['Dust Bowl', 0, 'gBb'],
      ['Echo Mesa', 1, 'bDha'],
      ['Dry River', 1, 'aecd'],
      ['Copper Road', 2, 'Gbci'],
      ['Amber Arch', 2, 'DhAe'],
      ['Sandstorm', 3, 'iFehd'],
      ['Red Horizon', 3, 'gIACi']
    ]
  ],
  [
    1,
    -1.5,
    126,
    [
      ['Opal Gate', 0, 'Acb'],
      ['Quartz Run', 1, 'iaBd'],
      ['Crystal Vault', 1, 'eBac'],
      ['Jade Mirror', 2, 'cdEh'],
      ['Amethyst', 2, 'AHce'],
      ['Shardline', 2, 'cFadh'],
      ['Onyx Prism', 3, 'IHFfi'],
      ['Diamond Core', 3, 'iCHiEI']
    ]
  ],
  [
    3,
    0.65,
    123,
    [
      ['Metro East', 0, 'adB'],
      ['Cloud Nine', 1, 'bIcd'],
      ['Arcade Row', 1, 'Agia'],
      ['Signal Hill', 2, 'eCiF'],
      ['Holo Park', 2, 'HAfe'],
      ['Overpass', 2, 'BCiai'],
      ['Gridlock', 3, 'FCfiH'],
      ['Midnight Run', 3, 'HifIca']
    ]
  ],
  [
    -1,
    1.45,
    128,
    [
      ['Solstice', 1, 'AbeD'],
      ['Redshift', 1, 'EdiG'],
      ['Antares', 2, 'gbHI'],
      ['Nova Port', 2, 'BDciC'],
      ['Superflare', 2, 'HafCd'],
      ['Eventide', 2, 'eCaFi'],
      ['Skyfall', 3, 'fHeDg'],
      ['Lightyear', 3, 'iIGbDa'],
      ['Perihelion', 3, 'AdFIhe'],
      ['Nebula Rush', 3, 'iHFFCd'],
      ['Pulsar', 3, 'DaIEIda'],
      ['Beyond Zero', 3, 'ICHIIHi']
    ]
  ]
]
const seedOffsets = { 24: 1, 40: 1, 60: 1 }
for (const [theme, relief, cadence, routes] of stages) {
  for (const [name, difficulty, score] of routes) {
    const index = tracks.length
    const seed = index * 32 + 53 + (seedOffsets[index] || 0)
    const path = []
    const stunts = []
    let metres = 0
    for (let j = 0; j < score.length; j++) {
      const code = score[j]
      const knots = bends[code.toLowerCase()]
      const direction = (j + index) % 2 ? 1 : -1
      const gain = (0.73 + 0.06 * difficulty + 0.02 * ((j * 3 + index) % 5)) * direction
      path.push(knots.map((k) => k * gain))
      const span = cadence + ((index * 3 + j * 13) % 23) - 11
      metres += Math.round(((knots.length + 3) * span + 106) / 10) * 10
      if (j === score.length - 1) break
      const size = (index * 3 + j * 5) % 7
      const stunt =
        code === code.toUpperCase() ? loop(metres, 460 + size * 20) : jump(metres, 150 + size * 10)
      metres += stunt.length
      stunts.push(stunt)
    }
    // Shorten the approaches on the marathon courses, preserving inversion
    // radii. Recompute the spacing from fixed control points for each.
    if (metres > 7900) {
      const sum = stunts.reduce((n, a) => n + a.length, 0)
      const ratio = (7900 - sum) / (metres - sum)
      let done = 0
      for (const stunt of stunts) {
        stunt.s = done + Math.round(((stunt.s - done) * ratio) / 10) * 10
        done += stunt.length
      }
      metres = 7900
    }
    const length = Math.ceil(metres / 100) * 100
    tracks.push(
      track(name, theme < 0 ? index % 4 : theme, difficulty, length, seed, stunts, path, relief)
    )
  }
}
tracks.forEach((t, i) => {
  t.world = Math.min(11, Math.floor(i / 8))
})

// Uniform cubic B-spline. The two derivatives at each join agree, so that
// lateral acceleration stays continuous even at the transition into a stunt.
const spline = (a, b, c, d, t) => {
  const u = 1 - t
  const t2 = t * t,
    u2 = u * u
  return (a * u2 * u + b * (4 - 6 * t2 + 3 * t * t2) + c * (4 - 6 * u2 + 3 * u * u2) + d * t * t2) / 6
}
const slope = (a, b, c, d, t) => {
  const u = 1 - t
  return ((b - a) * u * u + (c - b) * (1 + 2 * t * u) + (d - c) * t * t) / 2
}

function flightCourse(track, { path, relief }, phase = 0) {
  const stretches = []
  for (let i = 0; i <= track.stunts.length; i++) {
    const prev = track.stunts[i - 1],
      next = track.stunts[i]
    const start = prev ? prev.s + prev.length + 62 : 35
    const end = next ? next.s - 62 : track.length + 120
    const knots = path[i]
    if (!knots.length) continue
    const width = (end - start) / (knots.length + 3)
    const scale = Math.min(1, (width / 123) ** 2)
    const x = [0, 0, 0],
      y = [0, 0, 0]
    for (const [k, bend] of knots.entries()) {
      const grade = Math.sin(k * 1.98 + i * 0.94 + track.seed * 0.55 + phase)
      x.push((10 * bend + 4 * Math.sin(phase)) * scale)
      y.push(9 * grade * relief * scale)
    }
    x.push(0, 0, 0)
    y.push(0, 0, 0)
    stretches.push({ start, end, x, y, width })
  }
  return function course(s) {
    for (const r of stretches) {
      if (s <= r.start) break
      if (s >= r.end) continue
      const { x, y, width } = r
      const k = (s - r.start) / width
      const j = Math.min(x.length - 4, Math.floor(k)),
        t = k - j
      return {
        x: spline(x[j], x[j + 1], x[j + 2], x[j + 3], t),
        y: 1.6 + spline(y[j], y[j + 1], y[j + 2], y[j + 3], t),
        dx: slope(x[j], x[j + 1], x[j + 2], x[j + 3], t) / width,
        dy: slope(y[j], y[j + 1], y[j + 2], y[j + 3], t) / width
      }
    }
    return { x: 0, y: 1.6, dx: 0, dy: 0 }
  }
}

// Preserve the exact geometry of the original four courses for saved ghosts.
export function makeCourse(variant, phase = 0) {
  if (tracks[variant].stunts.length) return flightCourse(tracks[variant], paths[variant], phase)
  const coefficients = [
    [
      [30, 104, 0.5],
      [15, 74, -1.22],
      [3.4, 43, 2.1]
    ],
    [
      [30, 88, -0.7],
      [11, 55, 1.1],
      [3.8, 35, -2.3]
    ],
    [
      [26, 82, 1.2],
      [13, 51, -0.9],
      [5.1, 31, 0.62]
    ],
    [
      [23, 76, -1],
      [12, 43, 1.7],
      [4, 30, -0.4]
    ]
  ][variant]
  return function course(s) {
    const u = Math.max(0, Math.min(1, (s - 24) / 165))
    const ease = u * u * (3 - 2 * u),
      dEase = (6 * u * (1 - u)) / 165
    let x = 0,
      dx = 0
    for (const [a, k, p] of coefficients) {
      x += a * Math.sin(s / k + p)
      dx += (a / k) * Math.cos(s / k + p)
    }
    const h = s / (91 - variant * 6),
      b = s / 47
    const y = 5.1 * Math.sin(h) + 1.9 * Math.sin(b - 1) * Math.cos(0.3 * h) + 1.6
    const dy =
      (5.1 * Math.cos(h)) / (91 - variant * 6) +
      (1.9 * Math.cos(b - 1) * Math.cos(0.3 * h)) / 47 -
      (0.57 * Math.sin(b - 1) * Math.sin(0.3 * h)) / (91 - variant * 6)
    return { x: x * ease, y, dx: dx * ease + x * dEase, dy }
  }
}
