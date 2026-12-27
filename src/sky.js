import * as T from 'three'

import { climate } from './climate.js'
import { precipitation, relight } from './weather.js'

export function createSky(scene) {
  const precip = precipitation(scene)
  const uniforms = {
    flash: { value: 0 },
    night: { value: 0 },
    dusk: { value: 0 },
    planet: { value: new T.Vector3() },
    time: { value: 0 },
    biome: { value: 0 },
    cover: { value: 0 },
    sun: { value: new T.Vector3() },
    mode: { value: 0 }
  }
  for (let i = 0; i < 7; i++) uniforms['c' + i] = { value: new T.Color() }
  const sky = new T.Mesh(
    new T.SphereGeometry(740, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms,
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 dir;
      uniform vec3 c0,c1,c2,c3,c4,c5,c6,sun;
      uniform float flash,mode, night, cover, biome, time, dusk;
      uniform vec3 planet;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float clouds(vec2 p){
        return .55*noise(p)+.26*noise(p*2.3)+.13*noise(p*5.9)+.06*noise(p*15.);
      }
      void main(){
        vec3 d=normalize(dir);
        float h=max(0.,d.y);
        float r=distance(d,sun);
        vec3 col=mix(c3,c2,smoothstep(.0,.14,h));
        col=mix(col,c1,smoothstep(.09,.31,h));
        col=mix(col,c0,smoothstep(.24,.59,h));
        vec2 v=d.xz/(.15+h)+vec2(time*.008,time*.003);
        // A cloud deck projected onto a horizontal plane stays continuous
        // at the zenith and along the rear seam as the camera inverts.
        float f=clouds(v*vec2(1.8,4.)+1.23);
        float brush=clouds(v*vec2(2.7,8.)+.8*f);
        float wisp=clouds(v*vec2(3.,20.)+.6*brush+9.);
        float mass=.53*f+.3*brush+.11*wisp+.06*clouds(v*vec2(12.,18.)+.3*time*.023);
        float litEdge=smoothstep(.0,.19,mass-clouds(v*vec2(1.8,4.)+vec2(1.28,1.31)));
        float opacity=smoothstep(.414,.665,mass+cover)*smoothstep(.014,.184,h);
        float edge=pow(clamp(1.-abs(mass-.51)*7.,0.,1.),2.);
        vec3 cloud=mix(c6,c0,smoothstep(.4,.9,mass)*.75);
        cloud+=c4*(edge+litEdge*.55)*(.08+.87*exp(-r*5.));
        float flare=exp(-r*5.);
        col=mix(col,c4,flare*.74);
        float radius=mode==2.?.052:.074;
        col+=c4*(.38*exp(-abs(r-radius)*24.)+.35*exp(-abs(r-radius)*73.));
        col=mix(col,mix(c4,c5,smoothstep(-.1,.02,d.y-sun.y)),1.-smoothstep(radius-.001,radius+.001,r));
        col=mix(col,cloud,.87*opacity);
 float shafts=clouds(vec2((d.x-sun.x)/(.16+abs(d.y-sun.y))*2.,time*.018));
 col+=c4*flare*(.06+.3*shafts*shafts)*(1.-opacity);
 col+=vec3(.57,.69,1.)*flash*opacity*(.23+edge*.39);
        col=mix(col,c6,smoothstep(.648,.795,wisp)*.17*smoothstep(.08,.15,h));
        if(night>0. && h>.12){
          vec2 grid=(d.xz/(1.+h))*365.;
          float star=step(.993,hash(floor(grid)))*(1.-smoothstep(0.,.42,length(fract(grid)-.5)));
          col+=star*smoothstep(.12,.5,h)*(1.-opacity);
        }
        col=mix(col,c0,smoothstep(.0,.43,-d.y)*.73);

        if(biome==3.||biome==7.||biome==11.){
          // Direction-space sphere and an inclined equatorial ring. The
          // near half of the ring occludes the planet and the far half
          // passes behind it. The planet is lit from the right.
          vec3 center=normalize(vec3(planet.xy,-1.));
          vec3 right=normalize(cross(center,vec3(0.,1.,0.)));
          vec3 up=cross(right,center);
          vec2 q=vec2(dot(d,right),dot(d,up))/planet.z;
          float rad=length(q);
          vec3 above=vec3(.0006,.001,.005)+c1*.18+c6*.06*mass*mass;
          vec2 grid=d.xz/(1.+max(0.,d.y))*311.;
          float stars=step(.984,hash(floor(grid)))*(1.-smoothstep(0.,.39,length(fract(grid)-.5)));
          above+=vec3(.62,.83,1.)*stars;
          if(dot(center,d)>.55){
            float limb=exp(-abs(rad-1.)*15.);
            above+=limb*c2*2.;
            if(rad<1.){
              vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
              float light=clamp(dot(n,normalize(vec3(.9,.33,.33))),0.,1.);
              float land=clouds(n.xy*3.2+2.2*n.z);
              vec3 sphere=mix(vec3(.025,.15,.41),c2*1.4,smoothstep(.44,.58,land));
              if(biome==3.) sphere=mix(sphere,vec3(.07,.33,.22),smoothstep(.57,.63,land));
              else sphere=mix(sphere,c4,.48+.3*sin(24.*n.y+land*8.));
              sphere=mix(sphere,c5,smoothstep(.56,.7,clouds(n.yx*vec2(7.,12.)+n.z+land)));
              above=sphere*(.025+light)+vec3(.16,.55,1.)*limb*.82;
            }
            if(biome!=3.){
              vec2 ring=mat2(.94,.342,-.342,.94)*q;
              float radius=length(ring*vec2(1.,5.3));
              if((rad>=1.||ring.y<0.)&&radius>1.28&&radius<2.07)
                above=mix(above,c4*(.33+.23*sin(radius*95.)+.23*sin(radius*145.)),.78);
            }
          }
          col=mix(c3,above,smoothstep(-.03,.135,h));
        }
        if(biome==4.){
          vec2 water=v*3.+.05*time;
          float ripples=abs(noise(water+vec2(.09*time,0.))-noise(water*1.46-vec2(.05*time,.11*time)));
          col=mix(c3,mix(c1,c0,h),smoothstep(.0,.65,h));
          col+=c4*pow(h,1.25)*(.12+.52*exp(-15.*ripples));
          col+=c0*pow(max(0.,noise(vec2(d.x*17.+time*.14,d.y*.8))),5.)*.39;
        }
        if(biome==6.||biome==9.){
          float wave=sin(d.x*7.+d.z*3.+time*.25)*.11;
          float b=h-.25-wave-.07*noise(d.xz*9.+time*.13);
          float band=smoothstep(-.02,.015,b)*exp(-max(0.,b)*9.);
          vec3 veil=mix(vec3(.04,1.,.6),vec3(.7,.08,1.),smoothstep(.0,.14,b));
          col+=veil*band*(.31+.77*noise(d.xz*vec2(88.,2.)));
        }
        float haze=exp(-abs(d.y)*5.)*dusk;
        col=col*mix(vec3(1.),vec3(.78,.59,.84),dusk)+vec3(.52,.13,.045)*haze*(.23+exp(-2.*r));
        float midnight=smoothstep(.38,.96,dusk);
        col=mix(col,vec3(.008,.016,.074)+.085*col+vec3(.18,.09,.16)*haze,midnight);
        vec2 stars=d.xz/(1.+h)*392.;
        col+=midnight*step(.994,hash(floor(stars)))*(1.-smoothstep(.0,.37,length(fract(stars)-.5)))*smoothstep(.06,.22,h)*(1.-opacity);
        float moon=distance(d,normalize(vec3(-.38,.29,-1.)));
        col+=vec3(.68,.86,1.)*midnight*(1.-smoothstep(.037,.039,moon)+.3*exp(-moon*14.))*(1.-.8*opacity);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
    })
  )
  sky.layers.enable(1)
  sky.renderOrder = 1000
  sky.frustumCulled = false
  scene.add(sky)
  let lights, dayKey, dayFill
  const blueHour = new T.Color(0x243361)
  let menuSunX, daylight, baseFog, rain, density
  function theme(n, id = n, lamps) {
    menuSunX = id === 4 ? 0.18 : 0.09
    const weather = climate(id)
    if (lamps) {
      relight(scene, weather, lamps)
      lights = lamps
      dayKey = lamps.sun.intensity
      dayFill = lamps.hemi.intensity
    }
    precip.set(weather)
    uniforms.biome.value = weather.world
    uniforms.planet.value.set(weather.planetX ?? 0, 0.206, weather.planetRadius ?? 0.14)
    uniforms.night.value = Number(weather.night)
    uniforms.cover.value = weather.rain ? 0.13 : weather.snow ? 0.06 : 0
    weather.sky.forEach((color, i) => uniforms['c' + i].value.set(color))
    uniforms.mode.value = n
    scene.fog = new T.FogExp2(
      weather.fog,
      weather.underwater
        ? 0.0063
        : weather.orbital
          ? 0.0032
          : weather.rain
            ? 0.0055
            : weather.city
              ? 0.0034
              : 0.0042
    )
    daylight = !(weather.underwater || weather.orbital || weather.night)
    rain = weather.rain
    density = scene.fog.density
    baseFog = scene.fog.color.clone()
    scene.background = scene.fog.color
  }
  const glow = new T.Color(0xff9272)
  function update(camera, menu, time = 0, progress = 0, flash = 0) {
    uniforms.flash.value = flash
    const phase = progress * progress * (3 - 2 * progress) * (1 - menu)
    uniforms.dusk.value = daylight ? phase : 0
    if (daylight) {
      const night = T.MathUtils.smoothstep(phase, 0.38, 0.96)
      scene.fog.color
        .copy(baseFog)
        .lerp(glow, phase * 0.32)
        .lerp(blueHour, night * 0.92)
      if (lights) {
        lights.sun.intensity = dayKey * (1 - 0.84 * night)
        lights.hemi.intensity = dayFill * (1 - 0.44 * night)
      }
    }
    uniforms.time.value = time
    if (rain) {
      const wave = Math.sin(time * 0.41 + Math.sin(time * 0.17))
      uniforms.cover.value = 0.13 + 0.055 * wave
      scene.fog.density = density * (1 + 0.17 * wave)
    }
    precip.tick(time)
    sky.position.copy(camera.position)
    uniforms.sun.value
      .set(0.36 + (menuSunX - 0.36) * menu, 0.19 - 0.02 * menu - 0.127 * uniforms.dusk.value, -1)
      .normalize()
  }
  return { theme, update }
}
