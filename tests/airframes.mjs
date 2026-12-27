import { build } from 'vite'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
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
import {readWorkshop,airframes,liveries} from './workshop.js'
import '@fontsource/barlow-condensed/latin-800-italic.css'
document.body.innerHTML=''
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1.6,.1,100)
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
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
 // Contact sheet from the in-game WebGL assets in their factory palettes.
 window.gallery=async()=>{
  const sheet=document.createElement('canvas')
  sheet.width=1220
  sheet.height=1600
  const ctx=sheet.getContext('2d')
  await document.fonts.load('italic 800 60px "Barlow Condensed"')
  function text(s,x,y,size,color){
    ctx.font='italic 800 '+size+'px "Barlow Condensed",sans-serif'
    ctx.fillStyle=color
    ctx.fillText(s,x,y)
  }
  ctx.fillStyle='#0f1020';ctx.fillRect(0,0,sheet.width,sheet.height)
  text('SOLAR RUSH',36,83,76,'#ffdc24')
  text('10.2   /   DIE NEUEN AUTOS',786,77,40,'#f8fafc')
  for(let i=0;i<10;i++){
   const x=32+i%2*586,y=116+Math.floor(i/2)*292
   camera.position.set(7.4,6.4,6.95)
   camera.lookAt(0,1,-.38)
   window.previewModel(i+17)
   ctx.drawImage(renderer.domElement,26,10,588,375,x+164,y+4,404,264)
   ctx.fillStyle='#1c1930';ctx.fillRect(x,y+4,168,264)
   const {name,colors}=liveries[i+80]
   text(String(i+1).padStart(2,'0'),x+22,y+51,26,'#7bdcec')
   text(airframes[i+17].toUpperCase(),x+22,y+108,39,'white')
   text(name,x+22,y+150,26,'#c6c1dc')
   colors.forEach((color,j)=>{ctx.fillStyle=color;ctx.fillRect(x+22+31*j,y+191,27,13)})
   ctx.fillStyle=colors[0];ctx.fillRect(x,y+4,6,264)
  }
  document.body.replaceChildren(sheet)
  return renderer.getContext().getError()
 }
 window.thumbnails=()=>{
  const canvas=document.createElement('canvas')
  canvas.width=216*9
  canvas.height=136*3
  const ctx=canvas.getContext('2d')
  const background=scene.background
  scene.background=null
  camera.position.set(7.7,6.6,6.55)
  camera.lookAt(0,1,-.36)
  for(let i=0;i<airframes.length;i++){
    if(window.previewModel(i))throw Error('WebGL')
    ctx.drawImage(renderer.domElement,48,22,552,348,(i%9)*216,Math.floor(i/9)*136,216,136)
  }
  scene.background=background
  return canvas.toDataURL('image/webp',.90).split(',')[1]
 }
 window.previewModel=id=>{
 const ship=ships[0]
 ship.paint(0,readWorkshop({enabled:true,airframe:id,preset:id>=17?id+63:[50,54,59,66,79][id]??(id*7)%80}))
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
  for (let i = 0; i <= 26; i++) {
    assert.equal(await p.evaluate((i) => window.previewModel(i), i), 0)
    await p.screenshot({ path: dir + '/' + i + '.png' })
  }
  const atlas = await p.evaluate(() => window.thumbnails())
  await writeFile(dir + '/vehicles.webp', Buffer.from(atlas, 'base64'))
  assert.equal(await p.evaluate(() => window.gallery()), 0)
  await p.locator('canvas').screenshot({ path: dir + '/cars.png' })
  assert.deepEqual(errors, [])
  console.log('13 rivals, five distances, stock and 26 custom models verified')
} finally {
  await browser.close()
}
