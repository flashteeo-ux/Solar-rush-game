// Render deterministic situations with the real shaders and an isolated local bundle.
import { build } from 'vite'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const outDir = resolve('test-results/horizon-scenes')
await build({
  build: { outDir },
  plugins: [
    {
      name: 'test-horizon',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/src/main.js')) return
        return `
 import {createWorld} from './scene.js'
 import {Race} from './race.js'
 import {freeFlight} from './free.js'
 import './style.css'
 document.querySelectorAll('body > *:not(canvas)').forEach(e=>e.hidden=true)
 const canvas=document.querySelector('#game')
 createWorld(canvas).then(world=>{
 const extreme=new Race(82)
 extreme.rule='extreme'
 extreme.reset()
 world.setTrack(extreme)
 world.paint(0,{enabled:true,airframe:16,colors:['#e82b10','#fff3e0','#ffaa12','#33eedd'],wing:2,engine:1,pigment:1,number:10})
 const city=freeFlight(()=>{})
 const gl=canvas.getContext('webgl2')
 window.fly=(kind)=>{
  const g=kind==='city'?city:extreme
  if(!g.free){
   g.player.s=g.hazards.find(h=>h.kind===(kind==='cockpit'?0:kind)).s-65
   g.cockpit=kind==='cockpit'
   g.hits=2
   g.player.impact=.22
   g.enemies.forEach((r,i)=>{r.s=g.player.s+12+15*i;r.x=i%2?5:-5})
  }
  g.player.v=100
  world.render(g,13,0)
  return gl.getError()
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
    r.fulfill({ path: resolve(outDir, 'index.html'), contentType: 'text/html' })
  )
  await page.goto('http://localhost:4173/')
  await page.waitForFunction(() => !!window.fly)
  for (const kind of ['city', 0, 1, 2, 'cockpit']) {
    assert.equal(await page.evaluate((id) => window.fly(id), kind), 0)
    await page.screenshot({ path: resolve(outDir, kind + '.png') })
    console.log('WebGL', kind)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
