import * as T from 'three'
import { texture } from './materials.js'

// A small panorama for image-based lighting on the metallic chassis. Three.js
// prefilters this equirectangular texture according to each material's roughness.
export function relight(scene, weather, lamps) {
  const { sun, hemi, fill, rim } = lamps
  const { sky, night, city, led, lit } = weather
  sun.color.set(sky[4]).lerp(new T.Color('#fff2df'), 0.32)
  sun.intensity = night ? 2.2 : 2.7
  sun.position.set(3, city ? 3 : 5, -8)
  hemi.color.set(sky[1]).lerp(new T.Color('#f4f6ff'), night ? 0.48 : 0.73)
  hemi.groundColor.set(weather.shade).lerp(new T.Color(sky[3]), 0.3)
  hemi.intensity = night ? 1.5 : 1.35
  fill.color.set(led).lerp(new T.Color('#dae5ff'), 0.69)
  fill.intensity = 1.66
  rim.color.set(city ? lit : sky[4])
  rim.intensity = city ? 3.3 : 2.5
  for (const lamp of [sun, hemi, fill, rim]) lamp.layers.enable(1)
  const env = texture(256, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    for (const [offset, tone] of [
      [0, sky[0]],
      [0.35, sky[1]],
      [0.48, sky[3]],
      [0.51, weather.shade],
      [1, '#111423']
    ])
      grad.addColorStop(offset, tone)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 32; i++) {
      const height = (1 + Math.sin(i * 14.2) * 0.5) * (city ? 24 : 7)
      const x = i * 8
      ctx.fillStyle = weather.shade
      ctx.fillRect(x, 64 - height, 9, height)
      if (city) {
        ctx.fillStyle = i % 2 ? lit : led
        ctx.fillRect(x, 64 - height, 2, height)
        ctx.fillStyle = '#e5efff'
        ctx.fillRect(x + 2, 64 - height, 6, 2)
      }
    }
    ctx.fillStyle = '#fff'
    ctx.fillRect(43, 46, 15, 9)
    ctx.fillRect(121, 31, 72, 4)
    ctx.fillStyle = led
    ctx.fillRect(12, 68, 110, 2)
    ctx.fillRect(134, 68, 110, 2)
  })
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment?.dispose()
  scene.environment = env
  scene.environmentIntensity = city ? 1.14 : 0.79
}

// Fall in world coordinates. Wrapping the field around the camera avoids
// allocations per frame, also during the upside-down part of a loop.
export function precipitation(scene) {
  const count = 820,
    vertices = new Float32Array(count * 6)
  let seed = 1678
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < count; i++) {
    const p = i * 6
    for (let j = 0; j < 3; j++) vertices[p + j] = vertices[p + 3 + j] = rand()
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3))
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      snow: { value: 0 },
      rise: { value: 0 },
      tint: { value: new T.Color() }
    },
    vertexShader: `
      uniform float time,snow,rise;
      varying float brightness;
      void main(){
        vec3 size=vec3(53.,28.,70.);
        vec3 speed=mix(vec3(4.,-24.,.6),vec3(.6,-2.,.3),snow);
        speed.y=mix(speed.y,rise,step(.1,rise));
        float t=time+float(gl_VertexID%2)*mix(.038,.048,snow);
        vec3 pos=position*size+time*speed;
        pos=mod(pos-cameraPosition+size*.5,size)-size*.5;
        float gust=.5+.5*sin(time*.41+sin(time*.17));
        pos.x+=(1.-snow)*sin(time*.84)*pos.y*.18;
        pos.x+=snow*sin(pos.y+time*2.);
        brightness=(.08+.18*gust+.35*snow)*(1.-smoothstep(17.,26.,length(pos)))*smoothstep(2.,5.,length(pos));
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+pos+speed*(t-time),1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float brightness;
      void main(){
        gl_FragColor=vec4(tint,brightness);
        #include <colorspace_fragment>
      }`
  })
  const lines = new T.LineSegments(geometry, mat)
  lines.frustumCulled = false
  lines.visible = false
  scene.add(lines)
  return {
    set(weather) {
      lines.visible = !!(
        weather.rain ||
        weather.snow ||
        weather.ember ||
        weather.underwater ||
        weather.plasma
      )
      mat.uniforms.snow.value = Number(!weather.rain)
      mat.uniforms.rise.value = weather.ember ? 6.5 : weather.underwater || weather.plasma ? 2.5 : 0
      mat.uniforms.tint.value.set(
        weather.ember
          ? '#ff8732'
          : weather.underwater
            ? '#67fff0'
            : weather.plasma
              ? '#ba8bff'
              : '#d7edff'
      )
    },
    tick(time) {
      mat.uniforms.time.value = time
    }
  }
}
