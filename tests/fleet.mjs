// 8 ships and 8 simultaneous missiles in a real Three.js race scene.
// Fixed positions deliberately keep the whole group in the camera frustum.
import { build } from 'vite'
import { chromium } from '@playwright/test'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
await mkdir('test-results', { recursive: true })
const dir = await mkdtemp('test-results/fleet-')
await build({
  logLevel: 'error',
  build: { outDir: dir },
  plugins: [
    {
      name: 'fleet',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/vector.js'))
          return code.replace(
            /renderer.render\(scene, *camera\)/,
            'renderer.render(scene,camera);window.calls=renderer.info.render.calls'
          )
        if (id.endsWith('/src/scene.js'))
          return code.replace(
            'renderer.render(scene, camera)',
            'renderer.render(scene,camera);window.calls=renderer.info.render.calls'
          )
      },
      load(id) {
        if (!id.endsWith('/src/main.js')) return
        return `
 import {createWorld} from './scene.js'
 import {Race} from './race.js'
 import {readWorkshop} from './workshop.js'
 import {encodeLook} from './finish-code.js'
 import './style.css'
 document.querySelectorAll('body > *:not(canvas)').forEach(e=>e.hidden=true)
 const canvas=document.querySelector('#game')
 const race=new Race(0)
 race.enemies.length=7
 race.online={rockets:true}
 race.autoView=${process.env.AUTO === '1'}
 race.field=[race.player,...race.enemies]
 race.field.forEach((p,i)=>Object.assign(p,{s:125+i*7,x:i?6*((i%3)-1):0,shield:i%3===0?1:0,v:95,kit:i%3}))
 const shots=race.field.map((p,i)=>({s:138+i*6,x:p.x,owner:p,target:race.player,remaining:0.6,duration:1.4,v:125,vx:1}))
 race.combat={shots,explosions:[],target:race.enemies[2]}
 createWorld(canvas).then(world=>{
 world.setTrack(race)
 if(${process.env.CARS === '1'}){
 race.field.forEach((pilot,i)=>{
 const workshop=readWorkshop({enabled:true,airframe:i?16+i:26,preset:i?79+i:89,pigment:3+i%3,number:i+1})
 if(!i)world.paint(0,workshop)
 pilot.airframe=workshop.airframe
 pilot.look=encodeLook({workshop})
 })
 }
 world.resize(${Number(process.env.SCALE || 0.64)})
 const gl=canvas.getContext('webgl2')
 window.frameProbe=async(n)=>{
 const frames=[],calls=[]
 for(let i=0;i<n+2;i++){
 await new Promise(r=>requestAnimationFrame(r))
 const t=performance.now()
 race.time=2+i/60
 for(const pilot of race.field)pilot.s+=.65
 for(const q of shots)q.s+=.65
 world.render(race,race.time,0)
 if(i>=2){frames.push(t);calls.push(window.calls??0)}
 }
 return {frames,calls,glError:gl.getError(),dimensions:[gl.drawingBufferWidth,gl.drawingBufferHeight],renderer:canvas.dataset.renderer}
 }
 }).catch(e=>console.error(e))
 `
      }
    }
  ]
})
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/*', (r) =>
    r.fulfill({ path: resolve(dir, 'index.html'), contentType: 'text/html' })
  )
  await page.goto('http://localhost:4173/')
  await page.waitForFunction(() => !!window.frameProbe, null, { timeout: 90000 })
  const { frames, calls, glError, renderer, dimensions } = await page.evaluate(
    (n) => window.frameProbe(n),
    Number(process.env.FRAMES || 12)
  )
  console.log({
    renderer,
    dimensions,
    drawCalls: Math.max(...calls),
    fps: (((frames.length - 1) * 1000) / (frames.at(-1) - frames[0])).toFixed(1),
    glError
  })
  await page.screenshot({ path: dir + '/fleet.png' })
  console.log(dir)
  assert.equal(glError, 0)
  assert.deepEqual(errors, [])
  assert.match(renderer, /^(Detail|Vector) GL$/)
  assert.ok(calls.every((n) => n > 0))
} finally {
  await browser.close()
}
