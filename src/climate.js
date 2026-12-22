import { tracks } from './course.js'
// Art direction. Sky zenith, mid-sky, low sky, horizon haze, sun halo, cloud,
// fog, ambient shade, terrain in sunlight, track lamps and specular wetness.
// Indexed by permanent track ID so the weather repeats on the same course.
const palettes = [
  '552453 df5736 fe9f50 ffc18a fffeac be675a ffa978 511e34 ffab5d ff5224 .11',
  '090d32 482775 ec597d feab86 ffafdc a34ac9 996197 271741 e77d9d 57e9fa .25',
  '083860 3a99c9 ffbf7b fffab9 fffdd4 fdc181 ffc796 713136 ffc961 ff7833 .14',
  '060724 2c1664 802f87 b767a0 ffa2c0 603e92 503473 14163b 8a69fe 29efff .65',
  '100e3e 583f94 f66b99 ffb180 ffc0ab a475c5 a060aa 151944 ff568e 30f2ff .84',
  '70162e d44726 fa7326 f0be8a ffdb7a e6a57c d8876b 3f1726 fa6329 ffb43c .05',
  '170a3b 4821b7 c467f1 b0a7ff ffacff 8c60b9 825ec2 180d3f c477ec 99fbff .32',
  '243262 5885b5 ffb67a fff2d1 fff2b3 ffe3ef edb9ab 3a3a67 ffdfad ffb336 .22',
  '282040 b84d48 f99b54 f2c285 fff6b8 dc8274 ce9064 311729 c46d41 6de3f1 .05',
  '030d2a 143576 568cc6 c6ddfe eefbff 6b9ccd 6b8dcb 192349 a1c9fc 9cfffc .56',
  '020722 111b40 253e7b 5576b5 ffc6f8 384c75 34467c 0c1343 fc2488 2be6ff .95',
  '060629 1c2e76 2c84c7 5db1e8 9efdff 324c8a 325e97 121134 38a7e0 04e4ff .39',
  '042a61 2097de 9cdff1 fffddc fffdd0 e8f8ff bce6eb 20406a 96d1f7 ffa030 .21',
  '3a6378 a8dbd7 fdf0c7 fff0d8 ffffd2 fdc792 f1cbbb 805049 ffe49e f25636 .08',
  '031b30 006172 11acaa 8bfcd4 f1ffbb 427797 338484 052b43 37d9ae f2e465 .47',
  '281d44 af5366 fd9d49 fcd786 fff7bd d17b6a cd7c68 251d3c ffad38 46ffff .51',
  '220518 761131 cf2022 f17d42 ffd895 a13351 982d4a 260d2a e83e28 ffc236 .17',
  '143953 68a1b4 b1cbdc eceded ffe0c2 c0d2de 9eafc3 2e3f5b dfe9f2 23feba .47',
  '010820 012f58 147c9a 82ecce f0ffcd 17617d 22537e 0c203a 11ffc2 38efff .83',
  '391a35 9a353d fd6c3e fbc270 ffef9f d9835f e58961 371635 ff9441 ffc93a .12',
  '030922 1a203f 515676 9284a3 ffffed 413453 524369 161326 747497 f68f28 .35',
  '0c0332 2e1966 b045ba ff8db8 ffe6ff 8659b6 692874 201036 9d50bf ff5eb9 .41',
  '190d29 661d31 e73319 ff8532 ffb521 862832 a02928 240f21 ef3b14 ff941c .09',
  '030324 1c0966 5a31ad fc4a85 ff9389 5c2daf 522879 120d42 fc327d 33e9ff .85'
]

const weather = palettes.map((line, id) => {
  const tokens = line.split(' ')
  const wet = Number(tokens.pop())
  const [zenith, mid, low, skyline, sun, cloud, fog, shade, lit, led] = tokens.map(
    (color) => '#' + color
  )
  return {
    sky: [zenith, mid, low, skyline, sun, '#fffdf6', cloud],
    shade,
    lit,
    led,
    fog,
    wet,
    rain: id === 10 || id === 18,
    snow: id === 9 || id === 17,
    night: [1, 3, 6, 9, 10, 11, 14, 16, 18, 20, 21, 23].includes(id),
    city: [3, 4, 10, 15, 18, 23].includes(id)
  }
})

// Nine expedition biomes. Per-stage tinting uses a small hue bias so road
// beacons, distant fog, terrain and the metal reflections stay in agreement.
const biome = [
  '00000d 040a21 172d49 6b88a7 e6f6ff 365eff 394768 262633 bcc8dc 76e5ff .13',
  '83ffdf 219ea9 157592 075178 b4ffe9 16a2aa 076686 0d2441 2dcfb2 ffce77 .59',
  '1c0a28 5a1531 af241b ff7533 ffee91 73202b 9b352c 210f26 953136 ffbb42 .12',
  '010921 093259 517c96 cbd5e6 a3fbe9 49769d 7188b3 132741 a6eee4 8bffd3 .4',
  '02031a 15083d 342c86 6f66b7 ffa9c8 514ca5 453887 17123d b16dff ffb780 .68',
  '11183c 9d523b fe9749 ffbd69 ffefae d7813f f6a664 491830 e97546 ffff74 .08',
  '070721 1f1268 562da7 b950ef ffa7fc 4555cc 451ca0 0c1430 664eff 76ebff .55',
  '100925 381157 955493 f47a91 ffdf90 8c276b 803f88 130f37 ff5f84 4efffc .93',
  '090022 1b1879 534eb4 95e2ff fffba9 483cd4 585cba 101341 aa6dff 6cfaff .71'
]
for (const [id, track] of tracks.entries()) {
  if (id < 24) {
    weather[id].world = track.world ?? 0
    continue
  }
  const world = track.world ?? Math.min(11, Math.floor(id / 8))
  const parts = biome[world - 3].split(' ')
  const wet = Number(parts.pop())
  const bias = Math.sin((id + 1) * 1.82)
  const tones = parts.map((c) => {
    const rgb = c.match(/../g).map((x) => parseInt(x, 16))
    return (
      '#' +
      rgb
        .map((x, i) => {
          const alt = rgb[(i + (bias < 0 ? 2 : 1)) % 3]
          return Math.round(x + (alt - x) * 0.26 * Math.abs(bias))
            .toString(16)
            .padStart(2, '0')
        })
        .join('')
    )
  })
  const [zenith, mid, low, horizon, sun, cloud, fog, shade, lit, led] = tones
  weather.push({
    world,
    sky: [zenith, mid, low, horizon, sun, '#fffdf6', cloud],
    fog,
    shade,
    lit,
    led,
    wet,
    city: track.theme === 3,
    night: ![4, 8].includes(world),
    rain: world === 10 && id % 3 !== 0,
    snow: world === 6 && id % 2 === 0,
    orbital: [3, 7, 11].includes(world),
    underwater: world === 4,
    ember: world === 5,
    plasma: world === 9,
    planetX: 0.39 * Math.sin(id * 4.1),
    planetRadius: 0.126 + 0.061 * Math.cos(id * 3.7)
  })
}
export const climate = (id) => weather[id] ?? weather[0]
