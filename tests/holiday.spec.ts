import { test, expect, type Page } from '@playwright/test'
import { guideGroups } from '../src/zoo'

// Christmas mode is a look. These tests make sure it never touches a zoo.
// Every animal, name and sound here is made up.
const key='game-studio:draw-zoo:holiday'
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='
const toggle=(page:Page)=>page.getByRole('button',{name:'Christmas mode'})
const isOn=(page:Page,on:boolean)=>Promise.all([
  expect(toggle(page)).toHaveAttribute('aria-pressed',String(on)),
  expect(page.locator('body')).toHaveAttribute('data-holiday',on?'on':'off')
])
const choice=(page:Page)=>page.evaluate(k=>localStorage.getItem(k),key)
const save=(page:Page)=>page.evaluate(()=>{
  const {media,states}=JSON.parse(localStorage.getItem('game-studio:draw-zoo:v8')!)
  const latest=JSON.parse(states).latest
  // The clock keeps moving while a test runs.
  delete latest.minutes
  return JSON.stringify({media,latest})
})
const glow=(page:Page)=>page.locator('#glow').evaluate(el=>{
  const {opacity,visibility}=getComputedStyle(el)
  return visibility==='hidden'?0:Number(opacity)
})
// Start with a choice already made, so these tests behave the same in any month.
async function open(page:Page,holiday:'on'|'off',zoo?:object){
  await page.addInitScript(({key,holiday,zoo})=>{
    if(localStorage.length)return
    localStorage.setItem(key,holiday)
    if(zoo)localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify(zoo))
  },{key,holiday,zoo})
  await page.goto('/')
}

test('Christmas arrives in December, and a player can keep or skip it in any month',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-07-04T12:00:00'))
  await page.goto('/')
  await isOn(page,false)
  await page.clock.setFixedTime(new Date('2026-12-01T12:00:00'))
  await page.reload()
  await isOn(page,true)
  // Looking is not choosing. January goes back to the original zoo.
  expect(await choice(page)).toBeNull()
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00'))
  await page.reload()
  await isOn(page,false)
  await toggle(page).click()
  await isOn(page,true)
  await page.reload()
  await isOn(page,true)
  await toggle(page).click()
  await page.clock.setFixedTime(new Date('2027-12-25T12:00:00'))
  await page.reload()
  await isOn(page,false)
  expect(await choice(page)).toBe('off')
})

test('switching looks keeps every animal, recording, keeper and drawing in progress',async({page})=>{
  const resident=(name:string,extra={})=>({name,art:dot,fed:Date.now(),...extra})
  // An older ten-home zoo, so this also covers a save from before Christmas mode.
  const kinds=['Lagoon','Desert','Arctic','Coral Reef','Jungle','Taiga',null,null,null,null]
  await open(page,'off',{pencil:3,meals:7,minutes:720,
    pens:kinds.map((kind,i)=>({kind,keeper:i===1,animals:i===0?[resident('Tiny',{size:25,voice:'data:audio/webm;base64,YQ=='}),resident('Dot')]:i===2?[resident('Flake')]:[]})),
    draft:{name:'Half a yak',art:dot,guide:true,template:'Fox'}})
  await isOn(page,false)
  const before=await save(page)
  expect(before).toContain('Half a yak')
  const terrain=()=>page.locator('#terrain').evaluate((c:HTMLCanvasElement)=>c.toDataURL())
  const original=await terrain()
  await toggle(page).click()
  await isOn(page,true)
  expect(await terrain()).not.toBe(original)
  await expect(page.locator('.animal')).toHaveCount(3)
  await page.locator('#zones button').nth(1).click()
  await page.locator('#zones button').first().click()
  await toggle(page).click()
  await isOn(page,false)
  // The original map returns exactly, and the Christmas layers give their memory back.
  expect(await terrain()).toBe(original)
  expect(await page.locator('.festive canvas').evaluateAll(all=>(all as HTMLCanvasElement[]).every(c=>!c.width))).toBe(true)
  expect(await save(page)).toBe(before)
  // The exported file holds the zoo and nothing about the look.
  await toggle(page).click()
  await page.locator('#save').click()
  await page.evaluate(()=>{
    const real=URL.createObjectURL
    URL.createObjectURL=blob=>{(window as any).file=(blob as Blob).text();return real(blob)}
  })
  const download=page.waitForEvent('download')
  await page.locator('#export').click()
  await download
  const file=JSON.parse(await page.evaluate(()=>(window as any).file))
  expect(Object.keys(file).sort()).toEqual(['draft','meals','minutes','pencil','pens'])
  expect(file.pens[0].animals.map((a:{name:string})=>a.name)).toEqual(['Tiny','Dot'])
  expect(await save(page)).toBe(before)
})

test('draw a polar bear, switch looks while holding it, and place it in the snow',async({page})=>{
  await open(page,'on')
  await page.locator('#pencil').click()
  await page.getByRole('button',{name:'Winter',exact:true}).click()
  await page.getByRole('button',{name:'Polar bear',exact:true}).click()
  await page.locator('#pad').click()
  await expect(page.locator('#name')).toHaveValue('Polar bear')
  await page.locator('#ready').click()
  await expect(page.locator('#task')).toContainText('Choose a home for Polar bear')
  await toggle(page).click()
  await toggle(page).click()
  await isOn(page,true)
  await expect(page.locator('#task')).toContainText('Choose a home for Polar bear')
  await page.locator('.place').nth(1).click()
  await page.locator('.choice',{hasText:'Arctic'}).click()
  await expect(page.getByAltText('Polar bear')).toBeVisible()
  await page.reload()
  await expect(page.getByAltText('Polar bear')).toBeVisible()
  await isOn(page,true)
})

test('all six winter guides fit the paper and work without Christmas mode',async({page})=>{
  await open(page,'off')
  await page.locator('#pencil').click()
  await page.getByRole('button',{name:'Winter',exact:true}).click()
  expect(guideGroups.Winter).toHaveLength(6)
  for(const name of guideGroups.Winter){
    const button=page.getByRole('button',{name,exact:true})
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed','true')
    await expect(page.locator('#name')).toHaveValue(name)
    // Measure the outline in paper coordinates, with room for a crayon around the edge.
    const box=await page.locator('.guide').evaluate((svg:SVGSVGElement)=>{
      const {x,y,width,height}=svg.getBBox()
      return {left:x,top:y,right:x+width,bottom:y+height,width}
    })
    expect(box.left,name).toBeGreaterThan(20)
    expect(box.top,name).toBeGreaterThan(5)
    expect(box.right,name).toBeLessThan(880)
    expect(box.bottom,name).toBeLessThan(445)
    expect(box.width,name).toBeGreaterThan(200)
  }
  await page.locator('#pad').click()
  await page.reload()
  await page.locator('#pencil').click()
  await expect(page.getByRole('button',{name:'Gingerbread creature',exact:true})).toHaveAttribute('aria-pressed','true')
})

test('the lights sleep all day, wake at sunset and shine at night',async({page})=>{
  await open(page,'on')
  const clock=page.locator('#clock'),sleigh=page.locator('#sleigh')
  await clock.click()
  await expect(clock).toContainText('Noon')
  await expect.poll(()=>glow(page)).toBe(0)
  await expect(page.locator('#glow')).toHaveCSS('visibility','hidden')
  await expect(sleigh).toBeHidden()
  await clock.click()
  await expect(clock).toContainText('Sunset')
  await expect.poll(()=>glow(page)).toBeGreaterThan(.3)
  // Sunset is only the start: the lamps are not at full strength yet.
  expect(await glow(page)).toBeLessThan(.95)
  await expect(sleigh).toBeHidden()
  await clock.click()
  await expect(clock).toContainText('Night')
  await expect.poll(()=>glow(page)).toBe(1)
  await expect(sleigh).toHaveCSS('visibility','visible')
  // Light falls on the big tree, the hut and the bulbs, and leaves the far corner dark.
  const lit=await page.locator('#glow canvas').evaluateAll(all=>(all as HTMLCanvasElement[]).filter(c=>c.width&&!c.hidden).map(c=>{
    const at=(x:number,y:number)=>c.getContext('2d')!.getImageData(x,y,1,1).data[3]
    let on=0
    const {data}=c.getContext('2d')!.getImageData(0,0,1200,700)
    for(let i=3;i<data.length;i+=4)if(data[i]>40)on++
    return {tree:at(603,520),corner:at(4,690),share:on/840000}
  }))
  expect(lit[0].tree).toBeGreaterThan(120)
  expect(lit[0].corner).toBe(0)
  for(const layer of lit){
    expect(layer.share).toBeGreaterThan(.002)
    expect(layer.share).toBeLessThan(.6)
  }
  await toggle(page).click()
  await expect(page.locator('#glow')).toBeHidden()
  await expect(sleigh).toBeHidden()
})

test('reduced motion keeps the snow and the sleigh still, and the sleigh takes no taps',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await open(page,'on',{pencil:0,meals:0,minutes:1320,pens:Array.from({length:10},()=>({kind:null,keeper:false,animals:[]}))})
  await expect(page.locator('#clock')).toContainText('Night')
  await expect(page.locator('.snow canvas').first()).toBeVisible()
  expect(await page.evaluate(()=>document.getAnimations().filter(a=>a instanceof CSSAnimation).length)).toBe(0)
  // The sleigh parks in view above the hut.
  const [world,sleigh]=await Promise.all(['#world','#sleigh'].map(async id=>(await page.locator(id).boundingBox())!))
  expect(sleigh.x).toBeGreaterThan(world.x)
  expect(sleigh.y).toBeGreaterThan(world.y)
  expect(sleigh.x+sleigh.width).toBeLessThan(world.x+world.width)
  // The sleigh is the only decoration above the animals, and a tap goes straight through it.
  const under=await page.evaluate(()=>{
    const hits:string[]=[],box=document.querySelector('#sleigh')!.getBoundingClientRect()
    for(let i=1;i<20;i++)for(let j=1;j<12;j++){
      const hit=document.elementFromPoint(box.left+box.width*i/20,box.top+box.height*j/12)
      if(!hit||hit.closest('.festive'))hits.push(i+','+j)
    }
    return hits
  })
  expect(under).toEqual([])
  await page.emulateMedia({reducedMotion:'no-preference'})
  await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a instanceof CSSAnimation).length)).toBeGreaterThan(4)
})

test('the Christmas button fits phones and tablets, and no decoration takes a tap',async({page,hasTouch})=>{
  await open(page,'on')
  for(const [width,height] of [[1280,720],[768,1024],[375,667],[320,568]]){
    await page.setViewportSize({width,height})
    const button=toggle(page)
    await expect(button).toBeInViewport({ratio:1})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    // The clock stays on the title's row.
    const [title,clock]=await Promise.all(['h1','#clock'].map(async s=>(await page.locator(s).boundingBox())!))
    expect(Math.abs(title.y+title.height/2-clock.y-clock.height/2)).toBeLessThan(8)
    await page.locator('#world').scrollIntoViewIfNeeded()
    const blocked=await page.locator('#world').evaluate(world=>{
      const box=world.getBoundingClientRect(),hits:string[]=[]
      for(let i=1;i<24;i++)for(let j=1;j<14;j++){
        const hit=document.elementFromPoint(box.left+box.width*i/24,box.top+box.height*j/14)
        if(hit?.closest('.festive'))hits.push(i+','+j)
      }
      return hits
    })
    expect(blocked).toEqual([])
    if(hasTouch)await button.tap()
    else await button.click()
    await isOn(page,false)
    if(hasTouch)await button.tap()
    else await button.click()
    await isOn(page,true)
  }
})

test('Christmas mode still switches when the browser blocks storage',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})
  })
  await page.clock.setFixedTime(new Date('2026-06-01T12:00:00'))
  await page.goto('/')
  await isOn(page,false)
  await toggle(page).click()
  await isOn(page,true)
  await toggle(page).click()
  await isOn(page,false)
  expect(errors).toEqual([])
})
