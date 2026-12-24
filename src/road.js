import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { climate } from './climate.js'
import { texture, clearGroup } from './materials.js'

function surface(n, weather) {
  return texture(
    1536,
    2048,
    (c, w, h) => {
      let seed = 869
      const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      const image = c.createImageData(w, h)
      const base = [
        [65, 61, 68],
        [44, 43, 71],
        [64, 66, 72]
      ][n]
      const grooves = Array.from(
        { length: w },
        (_, x) => Math.sin(x * 0.033) * 2 + rand() * 8 + Math.cos(x * 0.14) * 1.7
      )
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const grain = grooves[x] + (rand() + rand() - 1) * 34
          for (let j = 0; j < 3; j++) image.data[i++] = base[j] + grain
          image.data[i++] = 255
        }
      }
      c.putImageData(image, 0, 0)
      const rect = (col, x, y, r, b) => {
        c.fillStyle = col
        c.fillRect(x, y, r, b)
      }
      for (let y = 0; y < h; y += 512) {
        rect('#100f1850', 0, y, w, 3)
        rect('#ffdfbf42', 0, y + 3, w, 2)
        for (const x of [239, 718, 1197]) {
          rect('#140f1975', x, y, 87, 5)
          rect('#231b2460', x + 20, y + 7, 47, 4)
        }
      }
      for (const x of [0, 1]) {
        c.save()
        if (x) {
          c.translate(w, 0)
          c.scale(-1, 1)
        }
        rect('#16162288', 0, 0, 104, h)
        rect('#201721bb', 108, 0, 5, h)
        rect('#ffddbd66', 113, 0, 3, h)
        rect('#fff2c9', 122, 0, 13, h)
        rect(weather.led, 143, 0, 5, h)
        rect('#e2a78e34', 193, 0, 3, h)
        rect('#17182080', 533, 0, 3, h)
        rect('#c4babc55', 536, 0, 2, h)
        for (let y = 0; y < h; y += 256) {
          rect(y % 512 === 0 ? weather.led : '#fbe4c2', 18, y, 77, 254)
          for (let i = 0; i < 4; i++) rect('#17172699', 30, y + i * 64, 54, 5)
          rect('#f1eaeb64', 162, y, 13, 34)
          rect('#1917209b', 202, y, 7, 23)
        }
        for (let y = 0; y < h; y += 1024) {
          rect('#fff0d7b6', 514, y + 175, 9, 368)
          rect('#fff0d775', 541, y + 175, 4, 98)
        }
        c.restore()
      }
      for (let i = 0; i < 6800; i++) {
        const x = rand() * w
        rect(rand() < 0.45 ? '#100c1b20' : '#ffe3c40e', x, rand() * h, rand() * 3, rand() * 52)
      }
    },
    true
  )
}
function rail(weather) {
  return texture(
    1024,
    128,
    (c, w, h) => {
      c.fillStyle = '#302830'
      c.fillRect(0, 0, w, h)
      for (const [a, b, color] of [
        [0, 6, '#ffe7bd'],
        [7, 12, '#80727a'],
        [18, 92, '#383138'],
        [33, 42, '#171620'],
        [80, 15, '#574d4f'],
        [101, 14, '#151421']
      ]) {
        c.fillStyle = color
        c.fillRect(0, a, w, b)
      }
      for (let i = 0; i < 4; i++) {
        c.fillStyle = weather.led
        c.fillRect(256 * i, 35, 238, 40)
        c.fillStyle = weather.wet > 0.24 ? '#e8ffff' : '#ffdd82'
        c.fillRect(256 * i, 36, 238, 14)
        c.fillStyle = '#191824'
        c.fillRect(256 * i, 0, 10, 128)
      }
      for (let i = 0; i < 6; i++) {
        c.fillStyle = '#ffdf8c'
        c.beginPath()
        c.moveTo(928 + i * 12, 80)
        c.lineTo(935 + i * 12, 80)
        c.lineTo(928 + i * 12, 95)
        c.lineTo(921 + i * 12, 95)
        c.fill()
      }
    },
    true
  )
}

// The rear of each loop is visible above the entrance straight. Give the
// deck a box girder with an illuminated central spine and inspection lights.
function underside(weather) {
  return texture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#111328'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 128) {
        ctx.fillStyle = '#383c5b'
        ctx.fillRect(32, y + 20, w - 64, 100)
        ctx.fillStyle = '#252339'
        ctx.fillRect(120, y + 32, w - 240, 70)
        ctx.fillStyle = '#767c92'
        ctx.fillRect(40, y + 15, w - 80, 8)
      }
      for (const x of [28, 450]) {
        ctx.shadowColor = weather.led
        ctx.shadowBlur = 24
        ctx.fillStyle = weather.led
        ctx.fillRect(x, 0, 34, 512)
        ctx.fillStyle = '#f0fffe'
        ctx.fillRect(x + 10, 0, 14, 512)
      }
      ctx.shadowColor = '#ff9522'
      for (let y = 0; y < 512; y += 256) {
        ctx.fillStyle = '#ffcf30'
        ctx.beginPath()
        for (const [x, h] of [
          [103, 150],
          [256, 50],
          [409, 150],
          [409, 202],
          [256, 102],
          [103, 202]
        ])
          ctx.lineTo(x, y + h)
        ctx.fill()
      }
    },
    true
  )
}

// Extra rows keep both arms of a loop visible simultaneously. Away from
// crossovers we stream and draw only the forward half of this allocation.
const rows = 753
function ribbon(points, material, period) {
  const size = points.length,
    geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(rows * size * 3), 3).setUsage(
    T.DynamicDrawUsage
  )
  const uv = new T.BufferAttribute(new Float32Array(rows * size * 2), 2).setUsage(T.DynamicDrawUsage)
  const normals = new T.BufferAttribute(new Float32Array(rows * size * 3), 3).setUsage(
    T.DynamicDrawUsage
  )
  const inds = []
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < size - 1; i++) {
      const k = j * size + i
      inds.push(k, k + 1, k + size, k + 1, k + 1 + size, k + size)
    }
  geometry.setIndex(inds)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('normal', normals)
  geometry.setAttribute('uv', uv)
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.draw = (start, samples) => {
    const active = samples.length
    geometry.setDrawRange(0, (active - 1) * 6 * (size - 1))
    for (let i = 0, k = 0; i < active; i++) {
      const s = start + i * 2
      const { x, y, z = -s, pitch = 0, jump } = samples[i]
      const upY = Math.cos(pitch),
        upZ = Math.sin(pitch)
      // Degenerate only the triangles spanning the gap, retaining the ramps.
      if (i < active - 1) {
        for (let j = 0; j < 6 * (size - 1); j++) {
          const a = i * 6 * (size - 1) + j
          geometry.index.array[a] = jump && samples[i + 1].jump ? 0 : inds[a]
        }
      }
      for (const [offset, height, u] of points) {
        positions.setXYZ(k, x + offset, y + height * upY, z + height * upZ)
        normals.setXYZ(k, 0, upY, upZ)
        uv.setXY(k++, u, s / period)
      }
    }
    geometry.index.needsUpdate = normals.needsUpdate = positions.needsUpdate = uv.needsUpdate = true
  }
  return mesh
}

export function road(scene, course, variant, trackId = variant) {
  const weather = climate(trackId)
  const wet = weather.wet
  // Reflect the view across the road tangent under the player's glider.
  // Layer 1 limits the pass to sky, architecture, lamps and the player.
  // Offscreen buffer only on the wettest courses and while quality allows.
  const reflector = weather.city
    ? new Reflector(new T.PlaneGeometry(1, 1), {
        textureWidth: 384,
        textureHeight: 224,
        multisample: 0,
        clipBias: 0.004
      })
    : null
  const group = new T.Group()
  const shader = new T.ShaderMaterial({
    uniforms: {
      asphalt: { value: surface(variant, weather) },
      mirror: { value: reflector?.getRenderTarget().texture ?? null },
      transformMirror: { value: reflector?.material.uniforms.textureMatrix.value ?? new T.Matrix4() },
      reflectStrength: { value: 0 },
      clock: { value: 0 },
      rain: { value: weather.rain ? 1 : 0 },
      wet: { value: wet },
      led: { value: new T.Color(weather.led) },
      color: { value: new T.Color(weather.sky[2]) },
      ...T.UniformsUtils.clone(T.UniformsLib.fog)
    },
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 p, normalW;
      varying vec4 ref;
      uniform mat4 transformMirror;
      void main(){
        vUv=uv;p=position;normalW=normal;
        ref=transformMirror*vec4(position,1.);
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 p, normalW;
      varying vec4 ref;
      uniform mat4 transformMirror;
      uniform sampler2D asphalt;
      uniform vec3 color,led;
      uniform float reflectStrength,wet,clock,rain;
      uniform sampler2D mirror;
      void main(){
        vec3 base=texture2D(asphalt,vUv).rgb;
        vec3 dir=normalize(p-cameraPosition);
        vec3 reflected=reflect(dir,normalize(normalW));
        float facing=clamp(dot(normalW,-dir),0.,1.);
        float fresnel=pow(1.-facing,4.);
        float center=abs(reflected.x-.16);
        float shine=.18*exp(-center*7.)+.16*exp(-center*33.);
        float edge=smoothstep(.31,.5,abs(vUv.x-.5));
        float grain=clamp((base.r-0.025)*12.,-.4,.7);
        vec3 col=base*(.93-.37*wet-.35*edge);
        col+=color*(.011+shine*(.07+.83*fresnel)*(.63+grain));
        // Fine aggregate perturbs the projected reflection. Larger patches
        // of smooth asphalt take more of the sky radiance at grazing angles.
        if(reflectStrength>.001 && ref.w>0.){
          vec2 projected=ref.xy/ref.w;
          vec2 jitter=vec2(grain*.009,grain*.045);
          float streak=texture2D(asphalt,vUv*vec2(.33,.117)+.24).r;
          jitter.y+=min(.27,streak)*.044;
          vec3 reflectedColor=texture2D(mirror,projected+jitter).rgb;
          float fade=smoothstep(.0,.065,min(min(projected.x,projected.y),min(1.-projected.x,1.-projected.y)));
          col+=reflectedColor*reflectStrength*fade*(.27+.32*fresnel+grain*.22);
        }
        float strip=1.-smoothstep(.0,.19,.5-abs(vUv.x-.5));
        float pools=smoothstep(.28,.85,.5+.24*sin(p.z*.38+p.x)+.24*sin(p.x*3.1-p.z*.23));
        col+=led*strip*strip*(wet*(.085+.17*pools)+.012);
        col+=color*wet*pools*shine*(.04+.36*fresnel);
 vec2 q=p.xz*1.7;
 float seed=fract(sin(dot(floor(q),vec2(13.83,71.2)))*127.33);
 float age=fract(clock*1.57+seed);
 float ripple=abs(length(fract(q)-.5)-.45*age);
 float ring=(1.-smoothstep(.0,.034,ripple))*(1.-age)*step(.58,seed);
 float nearDeck=1.-smoothstep(8.,26.,length(p-cameraPosition));
 col+=vec3(.42,.66,.95)*ring*rain*nearDeck*.31;
 float sunTrack=pow(max(0.,dot(reflected,normalize(vec3(.36,.19,-1.)))),85.);
 col+=color*sunTrack*(.18+.38*wet)*(.34+pools*.66)*(.57+grain);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const floor = ribbon(
    [
      [-11, 0, 0],
      [11, 0, 1]
    ],
    shader,
    32
  )
  let strength = 0
  const tangent = new T.Vector3(),
    axis = new T.Vector3(0, 0, 1),
    inverse = new T.Matrix4()
  if (reflector)
    floor.onBeforeRender = (renderer, scene, camera) => {
      shader.uniforms.reflectStrength.value = strength
      if (strength <= 0.001) return
      reflector.getReflectionCamera(camera).layers.set(1)
      reflector.onBeforeRender(renderer, scene, camera)
      // Our vertices are already in world space. Remove the plane's local
      // transform from the texture matrix returned by Reflector.
      shader.uniforms.transformMirror.value.multiply(inverse.copy(reflector.matrixWorld).invert())
    }
  group.add(floor)
  const deckMat = new T.MeshBasicMaterial({ map: underside(weather), side: T.BackSide })
  deckMat.onBeforeCompile = (program) => {
    program.vertexShader = program.vertexShader.replace(
      '#include <fog_vertex>',
      '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth*=.68;\n#endif'
    )
  }
  const deck = ribbon(
    [
      [-11.42, -0.3, 0],
      [-11.2, -2.5, 0.045],
      [11.2, -2.5, 0.955],
      [11.42, -0.3, 1]
    ],
    deckMat,
    24
  )
  group.add(deck)
  // The projected centerline of a jump remains visible as paired
  // holographic beacons, spaced in world metres along the flight arc.
  const trail = new T.BufferGeometry()
  const dots = new T.BufferAttribute(new Float32Array((rows + 1) * 2 * 3), 3)
  trail.setAttribute('position', dots)
  const markers = new T.LineSegments(trail, new T.LineBasicMaterial({ color: weather.led }))
  markers.frustumCulled = false
  group.add(markers)
  const railMat = new T.MeshBasicMaterial({ map: rail(weather), side: T.DoubleSide })
  for (const side of [-1, 1]) {
    const wall = ribbon(
      [
        [10.78 * side, -0.1, 0],
        [11 * side, 0.82, 0.85],
        [11.52 * side, 0.9, 1],
        [11.52 * side, -0.4, 0]
      ],
      railMat,
      11
    )
    const position = wall.geometry.attributes.position
    const uv = wall.geometry.attributes.uv
    const oldDraw = wall.draw
    wall.draw = (start, samples) => {
      oldDraw(start, samples)
      for (let i = 0; i < samples.length * 4; i++) uv.setXY(i, uv.getY(i) * side, uv.getX(i))
    }
    wall.layers.enable(1)
    group.add(wall)
  }
  scene.add(group)
  let prevStart = null
  return {
    update(s, t, menu, race, quality = 1) {
      const { x, y, z = -s, pitch = 0, stunt } = course(s)
      const allowed = reflector && !stunt && quality > 0.7 && Math.abs(pitch) < 0.25
      // Fade over 48 metres either side of take-off or a loop approach.
      const damp = wet * (0.82 + 0.18 * Math.sin(t * 0.41 + Math.sin(t * 0.17)))
      shader.uniforms.clock.value = t
      shader.uniforms.wet.value = damp
      strength = allowed ? damp : 0
      if (allowed && (course(s + 48).stunt || course(s - 48).stunt)) {
        for (let d = 4; d <= 48; d += 4) {
          if (course(s + d).stunt || course(s - d).stunt) {
            strength = (damp * d) / 48
            break
          }
        }
      }
      if (strength) {
        reflector.position.set(x, y, z)
        reflector.quaternion.setFromUnitVectors(axis, tangent.set(0, Math.cos(pitch), Math.sin(pitch)))
        reflector.updateMatrixWorld()
      }
      const loop = race?.track?.stunts?.find(
        (a) => a.type === 'loop' && s >= a.s - 540 && s <= a.s + a.length + 180
      )
      const start = Math.floor((loop ? Math.min(loop.s - 360, s - 48) : s - 48) / 16) * 16
      if (start === prevStart) return
      const samples = Array.from({ length: loop ? rows : 380 }, (_, i) => course(start + i * 2))
      let count = 0
      for (let i = 0; i + 1 < samples.length; i += 2) {
        if (!samples[i].jump) continue
        for (const side of [-1, 1])
          for (const { x, y, z, air } of [samples[i], samples[i + 1]])
            dots.setXYZ(count++, x + 10 * side, y + air, z)
      }
      dots.needsUpdate = true
      trail.setDrawRange(0, count)
      group.children.forEach((m) => m.draw?.(start, samples))
      prevStart = start
    },
    dispose() {
      reflector?.geometry.dispose()
      reflector?.dispose()
      shader.uniforms.asphalt.value.dispose()
      clearGroup(group)
    }
  }
}
