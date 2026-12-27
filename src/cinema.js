import { patternGLSL } from './paint-patterns.js'
import * as T from 'three'
import { climate } from './climate.js'

// Only the hero hull casts into this small moving frustum. The receiver
// follows the local deck tangent so the projection survives inversions.
export function deckShadow(renderer, scene, sun, ship) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const cam = sun.shadow.camera
  Object.assign(cam, { left: -7, right: 7, bottom: -7, top: 7, near: 1, far: 50 })
  cam.updateProjectionMatrix()
  sun.shadow.mapSize.set(512, 512)
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.00045
  sun.shadow.radius = 2
  scene.add(sun.target)
  const mat = new T.ShadowMaterial({ opacity: 0.48, depthWrite: false })
  const receiver = new T.Mesh(new T.PlaneGeometry(13, 14).rotateX(-Math.PI / 2), mat)
  receiver.receiveShadow = true
  receiver.renderOrder = 1
  scene.add(receiver)
  const delta = new T.Vector3()
  return (p, quality, air, menu, enabled) => {
    const root = ship.group
    const show =
      enabled &&
      quality > 0.72 &&
      air < 0.08 &&
      !p.cloak &&
      !p.phase &&
      Math.abs(p.x) < 6.5 &&
      root.visible
    receiver.visible = !!show
    if (sun.castShadow !== !!show) {
      sun.castShadow = !!show
      renderer.shadowMap.needsUpdate = true
    }
    sun.target.position.copy(root.position)
    delta.set(5, 9, -10).applyQuaternion(root.quaternion)
    sun.position.copy(root.position).add(delta)
    if (!show) return
    root.traverseVisible((o) => {
      if (o.isMesh && !o.material.transparent) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    receiver.position.copy(root.position)
    receiver.quaternion.copy(root.quaternion)
    receiver.translateY(0.043)
    mat.opacity = (0.46 + menu * 0.12) * Math.min(1, 6.5 - Math.abs(p.x))
  }
}

// Object-space microflake and moving interference pigment stay anchored
// to wing panels as the camera and the vehicle rotate independently.
export function enamel(materials) {
  const clock = { value: 0 },
    finish = { value: 0 },
    wear = { value: 0 }
  for (const [name, m] of Object.entries(materials)) {
    if (!m.isMeshStandardMaterial) continue
    if (name === 'Titanium' || name === 'Graphite') {
      m.metalness = 0.83
      m.roughness = 0.31
    }
    if (name === 'Canopy') {
      m.metalness = 0.67
      m.roughness = 0.12
      m.envMapIntensity = 1.8
    }
    if (!['Vermilion', 'Amber', 'Porcelain', 'Carbon'].includes(name)) continue
    m.metalness = name === 'Amber' ? 0.68 : name === 'Porcelain' ? 0.22 : 0.43
    m.roughness = name === 'Carbon' ? 0.37 : 0.235
    m.envMapIntensity = 1.23
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { paintTime: clock, finishId: finish, wear })
      shader.vertexShader =
        'varying vec3 hullPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nhullPoint=position;'
        )
      shader.fragmentShader =
        patternGLSL +
        'varying vec3 hullPoint; uniform float paintTime,finishId,wear;\n' +
        shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `
 #include <roughnessmap_fragment>
 vec3 hp=hullPoint;
 float coatEdge=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
 vec3 cell=fract(floor(hp*260.)*.1031);
 cell+=dot(cell,cell.yzx+33.33);
 float flake=fract((cell.x+cell.y)*cell.z);
 float detail=1.-smoothstep(.002,.015,length(fwidth(hp)));
 roughnessFactor=clamp(roughnessFactor+detail*(flake-.5)*.13,.08,1.);
 diffuseColor.rgb+=vec3(.085,.11,.14)*coatEdge;
 float scar=sin(31.*hp.x+hp.z*9.)*sin(3.*hp.z-hp.y*6.);
 float abrasion=smoothstep(.58,.94,scar+flake*.16)*wear;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.04,.039),abrasion);
 roughnessFactor+=abrasion*.42;
 if(finishId>2.5){diffuseColor.rgb=patterned(diffuseColor.rgb,hp,finishId,paintTime);}
 else if(finishId>.5){
 float stripe=hp.z+.53*abs(hp.x)+hp.y*.15;
 float sweep=fract(stripe*.25-paintTime*.28);
 vec3 pigment=.55+.45*cos(6.283*(sweep+vec3(.02,.41,.69)+coatEdge*.31));
 if(finishId>1.5) pigment=vec3(1.,.48,.065);
 float flash=pow(max(0.,1.-abs(sweep-.5)*3.),4.);
 diffuseColor.rgb=mix(diffuseColor.rgb,pigment,.16+.42*flash);
 totalEmissiveRadiance+=pigment*flash*.58;
 }`
        )
    }
  }
  return (time, id, damage) => {
    wear.value = Math.min(1, damage * 0.32)
    clock.value = time
    finish.value = id
  }
}

// Camera-facing fireballs, with several octaves of advected noise per burst.
export function fireball() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { age: { value: 0 } },
    vertexShader: `varying vec2 st;
 void main(){st=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
 v.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 st; uniform float age;
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec2 p=st*3.6-vec2(0.,age*3.);
 float n=noise(p)*.53+noise(p*2.3+age)*.29+noise(p*5.4)*.13+noise(p*12.)*.05;
 float r=length(st)+.66*(n-.5);
 float heat=clamp(1.42-r-1.18*age,0.,1.);
 vec3 col=mix(vec3(.042,.032,.045),vec3(.98,.09,.006),smoothstep(.21,.52,heat));
 col=mix(col,vec3(1.,.64,.04),smoothstep(.54,.84,heat));
 col=mix(col,vec3(1.,.98,.72),smoothstep(.8,1.,heat));
 gl_FragColor=vec4(col,(1.-smoothstep(.51,.84,r))*(1.-smoothstep(.42,1.,age))*(1.-smoothstep(.8,1.,length(st))));
 #include <colorspace_fragment>
 }`
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(), material)
  mesh.renderOrder = 3
  return mesh
}
export function stormLight(scene) {
  const flash = new T.HemisphereLight(0xa6d7ff, 0x754bba, 0)
  scene.add(flash)
  return (race, t, menu) => {
    const wet = climate(race.variant).rain
    const cycle = (t + race.variant * 1.9) % 16
    const pulse = wet && !menu ? Math.exp(-cycle * 7) + 0.48 * Math.exp(-Math.abs(cycle - 0.24) * 17) : 0
    flash.intensity = pulse * 2.7
    return pulse
  }
}

// Two wing-tip vortices in a single buffer. Reconstruct recent positions
// along the course, including banked sections, rather than stretching screen UVs.
export function vortices(scene) {
  const N = 16
  const geometry = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array((N + 1) * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = [],
    index = []
  for (let wing = 0; wing < 2; wing++)
    for (let i = 0; i <= N; i++) {
      const n = 2 * (wing * (N + 1) + i)
      uv.push(0, i / N, 1, i / N)
      if (i < N) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
  geometry.setAttribute('position', pos)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const material = new T.ShaderMaterial({
    uniforms: { intensity: { value: 0 }, tint: { value: new T.Color() } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float intensity;
 void main(){float edge=1.-abs(2.*v.x-1.);
 gl_FragColor=vec4(tint,intensity*(1.-v.y)*(.2*edge+.8*pow(edge,6.)));
 #include <colorspace_fragment>
 }`
  })
  const wake = new T.Mesh(geometry, material)
  wake.frustumCulled = false
  scene.add(wake)
  return (race, p, course, menu, boost, height) => {
    const drift = race.player.drifting ? 1 : Math.min(1, (race.slideTime || 0) * 5)
    const amount = Math.min(0.85, 0.64 * boost + 0.75 * race.draft + drift)
    wake.visible = menu < 0.05 && !p.cloak && amount > 0.02 && !race.cockpit
    if (!wake.visible) return
    material.uniforms.intensity.value = amount
    material.uniforms.tint.value.set(drift > 0.3 ? 0xffae52 : race.draft > 0.55 ? 0x72ffcb : 0x75e6ff)
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        dist = 1.65 + u * 12,
        c = course(p.s - dist)
      for (let wing = 0; wing < 2; wing++) {
        const side = wing * 2 - 1,
          spread = side * (2.62 + 0.32 * u)
        const h = 1.1 + height + c.air + spread * p.roll * 0.74
        for (let edge = 0; edge < 2; edge++)
          pos.setXYZ(
            wing * (N + 1) * 2 + 2 * i + edge,
            c.x + p.x + spread - (p.vx * dist) / 120 + (edge - 0.5) * (0.25 + u * 0.85),
            c.y + h * Math.cos(c.flightPitch) + (edge - 0.5) * 0.14,
            c.z + h * Math.sin(c.flightPitch)
          )
      }
    }
    pos.needsUpdate = true
  }
}
