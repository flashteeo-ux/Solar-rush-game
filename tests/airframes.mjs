import { build } from 'vite'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const dir = 'test-results/airframes'
await build({
  logLevel: 'error',
  build: { outDir: dir },
  plugins: [
    {
      name: 'airframes',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/src/main.js')) return
        return `
import * as T from 'three'
import {loadShip,makeShips} from './ships.js'
import {readWorkshop} from './workshop.js'
document.body.innerHTML=''
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1.6,.1,100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(640,400)
document.body.style.margin='0'
document.body.append(renderer.domElement)
scene.background=new T.Color(0x1c1930)
scene.add(new T.HemisphereLight(0xffffff,0x97aaff,2))
const sun=new T.DirectionalLight(0xffefdb,3)
sun.position.set(6,7,4)
scene.add(sun)
camera.position.set(4.5,8.7,8.1)
camera.lookAt(0,1,0)
const flat=()=>({x:0,y:0,z:0,dx:0,flightPitch:0,air:0})
const pilot={s:0,x:0,v:0,vx:0,impact:0,roll:0}
loadShip().then(src=>{
 const ships=makeShips(scene,src)
 const inspect=(ship,d)=>{
 ship.position(pilot,flat,0,0,0,false,d)
 const ids=[]
 ship.group.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)ids.push(o.geometry.uuid)})
 return ids
 }
 window.check=ships.slice(1).map(ship=>{
 const result=[8,47,49,110,225].map(d=>inspect(ship,d))
 ship.group.visible=false
 return result
 })
 window.previewModel=id=>{
 const ship=ships[0]
 ship.paint(0,readWorkshop({enabled:true,airframe:id,preset:[50,54,59,66,79][id]??(id*7)%80}))
 ship.kit(0)
 inspect(ship,0)
 renderer.render(scene,camera)
 return renderer.getContext().getError()
 }
})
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
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (r) => r.fulfill({ path: resolve(dir, 'index.html'), contentType: 'text/html' }))
  await p.goto('http://localhost/')
  await p.waitForFunction(() => !!window.check)
  const list = await p.evaluate(() => window.check)
  assert.equal(list.length, 13)
  for (const [near, ...far] of list) {
    assert.ok(near.length >= 4)
    for (const parts of far) assert.deepEqual(parts, near)
  }
  for (let i = 0; i <= 14; i++) {
    assert.equal(await p.evaluate((i) => window.previewModel(i), i), 0)
    await p.screenshot({ path: dir + '/' + i + '.png' })
  }
  assert.deepEqual(errors, [])
  console.log('13 rivals, five distances, stock and fourteen custom models verified')
} finally {
  await browser.close()
}
