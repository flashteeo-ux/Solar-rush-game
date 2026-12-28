import * as T from 'three'

// A single draw in either renderer. The gate is tangent to the flying line
// rather than world-up, so an inverted or airborne finish is still legible.
export function trainingGate(scene) {
  const gate = new T.Mesh(
    new T.PlaneGeometry(23, 10),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord;uniform float time;
      void main(){
        vec2 p=vec2(abs(coord.x-.5)*23.,coord.y*10.);
        float edge=min(10.4-p.x,8.25-p.y);
        float light=exp(-abs(edge)*2.7);
        vec3 cyan=vec3(.14,.97,1.);
        vec3 color=cyan;
        float alpha=.78*light;
        if(edge<0.){
          float tile=mod(floor(p.x*1.25)+floor(p.y*1.25),2.);
          color=mix(vec3(.06,.04,.15),vec3(.98,.99,1.),tile);
          alpha=.98;
        }
        if(abs(edge)<.13 || edge< -1.3){color=cyan;alpha=1.;}
        if(p.y<.14){color=cyan;alpha=.98;}
        if(p.x>9.3 && p.x<10.1 && p.y>0.3 && p.y<8.){
          float streak=fract(p.y*.48 - .22*abs(p.x-9.7)-time*.65);
          alpha=max(alpha,smoothstep(.5,.8,streak)*.94);
        }
        if(alpha<.01) discard;
        gl_FragColor=vec4(color,alpha);
      }`
    })
  )
  gate.visible = false
  scene.add(gate)
  return (race, course) => {
    const end = race.practice?.end
    gate.visible =
      end != null && end < race.track.length && end - race.player.s < 300 && end - race.player.s > -8
    if (!gate.visible) return
    const q = course(end)
    gate.position.set(q.x, q.y + q.air + 5 * Math.cos(q.flightPitch), q.z + 5 * Math.sin(q.flightPitch))
    gate.rotation.x = q.flightPitch
    gate.material.uniforms.time.value = race.time
  }
}
