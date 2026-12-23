import { test, expect } from '@playwright/test'
test('a drawing becomes an animal, eats, gets a keeper and survives a reload', async ({page,hasTouch}) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('heading')).toHaveText('My Zoo')
  await expect(page.locator('.animal')).toHaveCount(0)
  await page.locator('#pencil').click()
  const pad=page.locator('#pad')
  await expect(page.locator('#ready')).toBeDisabled()
  if(hasTouch)await pad.tap()
  else {
    const box=(await pad.boundingBox())!
    await page.mouse.move(box.x+50,box.y+50);await page.mouse.down()
    await page.mouse.move(box.x+110,box.y+70,{steps:7});await page.mouse.up()
  }
  await page.locator('#undo').click()
  await expect(page.locator('#ready')).toBeDisabled()
  await page.locator('#redo').click()
  await page.locator('#ready').click()
  await page.locator('.place').first().click()
  await expect(page.getByAltText('Saltwater crocodile')).toBeVisible()
  await page.locator('.place').first().click()
  await page.locator('.feed').click()
  await page.locator('.place').first().click()
  await page.locator('#hire').click()
  await page.reload()
  await expect(page.locator('.walker')).toHaveCount(1)
  await expect(page.getByAltText('Saltwater crocodile')).toBeVisible()
  await expect(page.locator('#pencil')).toBeVisible()
  await page.locator('#save').click()
  await page.locator('#checkpoint').click()
  await expect(page.locator('.row').first()).toContainText('1 animal · 1 meal')
  await expect(page.locator('.row').last()).toContainText('1 animal · 0 meals')
  await page.locator('.restore').first().click()
  await expect(page.locator('#contents')).toContainText('This zoo has 1 animal and 1 meal.')
  expect(errors).toEqual([])
})

test('Clear removes all marks in one undoable step and keeps the name and guide',async({page,hasTouch})=>{
  await page.goto('/')
  await page.locator('#pencil').click()
  const pad=page.locator('#pad')
  const clear=page.getByRole('button',{name:'Clear',exact:true})
  const picture=()=>pad.evaluate((canvas:HTMLCanvasElement)=>canvas.toDataURL())
  const blank=await picture()
  await expect(clear).toBeDisabled()
  await page.locator('#name').fill('Pebble')
  await pad.click({position:{x:30,y:30}})
  await pad.click()
  const drawing=await picture()
  await page.getByRole('button',{name:'Erase'}).click()
  if(hasTouch)await clear.tap()
  else await clear.click()
  expect(await picture()).toBe(blank)
  await expect(clear).toBeDisabled()
  await expect(page.locator('#ready')).toBeDisabled()
  await expect(page.locator('[data-tool="Draw"]')).toHaveAttribute('aria-pressed','true')
  await page.locator('#undo').click()
  expect(await picture()).toBe(drawing)
  await page.locator('#redo').click()
  await page.reload()
  await page.locator('#pencil').click()
  await expect(page.locator('#name')).toHaveValue('Pebble')
  await expect(page.locator('.guide')).toBeVisible()
  await pad.click()
  await page.locator('#undo').click()
  expect(await picture()).toBe(blank)
})

test('Fill meets a thick curved outline without a pale seam or a spill',async({page})=>{
  await page.goto('/')
  await page.locator('#pencil').click()
  const pad=page.locator('#pad')
  // A fractional radius gives the inner and outer edges partial coverage.
  await pad.evaluate((c:HTMLCanvasElement)=>{
    const ctx=c.getContext('2d')!
    ctx.beginPath()
    ctx.arc(450,225,100.5,0,2*Math.PI)
    ctx.lineWidth=40
    ctx.strokeStyle='#193d35'
    ctx.stroke()
  })
  await page.locator('#mix').fill('#ff8800')
  await page.getByRole('button',{name:'Fill',exact:true}).click()
  await pad.click()
  const result=await pad.evaluate((c:HTMLCanvasElement)=>{
    const ctx=c.getContext('2d')!
    const data=ctx.getImageData(350,125,201,201).data
    let gaps=0
    for(let y=0;y<201;y++)for(let x=0;x<201;x++){
      if((x-100)**2+(y-100)**2<99**2 && data[4*(y*201+x)+3]!==255)gaps++
    }
    const pixel=(x:number)=>[...ctx.getImageData(x,225,1,1).data]
    return {gaps,center:pixel(450),edge:pixel(530),outline:pixel(550),outside:pixel(580)}
  })
  expect(result.gaps).toBe(0)
  expect(result.center).toEqual([255,136,0,255])
  expect(result.edge[0]).toBeGreaterThan(25)
  expect(result.edge[0]).toBeLessThan(255)
  expect(result.outline).toEqual([25,61,53,255])
  expect(result.outside).toEqual([0,0,0,0])
})

test('the name and placement button stay in view on short screens',async({page,hasTouch})=>{
  const sizes=hasTouch ? [[375,667],[844,390]] : [[1280,720],[320,568]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.goto('/')
    await page.locator('#pencil').click()
    const ready=page.locator('#ready')
    await expect(ready).toBeInViewport({ratio:1})
    await expect(page.locator('#name')).toBeInViewport({ratio:1})
    const pad=page.locator('#pad')
    if(hasTouch)await pad.tap()
    else await pad.click()
    await expect(ready).toBeEnabled()
    await page.locator('[aria-label="Maroon"]').click()
    await expect(ready).toBeInViewport({ratio:1})
    await ready.click()
    await expect(page.locator('#task')).toContainText('Choose a home')
    await page.locator('.place').first().click()
  }
})

test('build on the last map, change the habitat and recover a checkpoint',async({page})=>{
  await page.goto('/')
  await page.locator('#zones button').last().click()
  await expect(page.locator('.place')).toHaveCount(2)
  await page.locator('.place').last().click()
  await expect(page.locator('.choice')).toHaveCount(13)
  await page.getByRole('button',{name:'Swamp'}).click()
  const home=page.getByRole('button',{name:'Swamp 18'})
  await home.click()
  await page.locator('#hire').click()
  await page.locator('#save').click()
  await page.locator('#checkpoint').click()
  await page.locator('#close').click()
  await home.click()
  await page.locator('#change').click()
  await page.getByRole('button',{name:'Jungle',exact:true}).click()
  await expect(page.locator('.walker')).toHaveCount(1)
  await page.reload()
  await page.locator('#zones button').last().click()
  await expect(page.getByRole('button',{name:'Jungle 18'})).toBeVisible()
  await page.locator('#save').click()
  await page.locator('.restore').first().click()
  await expect(page.locator('#contents')).toContainText('This zoo has 0 animals and 0 meals.')
  await page.locator('#accept').click()
  await page.locator('#zones button').last().click()
  await expect(home).toBeVisible()
  await expect(page.locator('.walker')).toHaveCount(1)
})

test('choose a template, resume a drawing and build in the tundra',async({page})=>{
  await page.goto('/')
  await page.locator('#pencil').click()
  await expect(page.locator('[data-template]')).toHaveCount(31)
  await page.getByRole('button',{name:'Dragonfly',exact:true}).click()
  await expect(page.locator('#ready')).toBeDisabled()
  await page.locator('#pad').click()
  await page.locator('#name').fill('Wings')
  await page.getByRole('button',{name:'Free draw'}).click()
  await expect(page.locator('.guide')).toBeHidden()
  await page.getByRole('button',{name:'Toucan',exact:true}).click()
  await page.reload()
  await page.locator('#pencil').click()
  await expect(page.locator('[data-template="Toucan"]')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#name')).toHaveValue('Wings')
  await page.locator('#ready').click()
  await page.locator('#zones button').nth(1).click()
  await page.locator('.place').first().click()
  await page.getByRole('button',{name:'Tundra',exact:true}).click()
  await expect(page.getByAltText('Wings')).toBeVisible()
  await expect(page.getByRole('button',{name:'Tundra 5'})).toBeVisible()
})

test('mix colors, resize, record a synthetic tone and restore the sound',async({page,browserName})=>{
  // Create a synthetic audio stream entirely inside the test browser.
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      const ctx=new AudioContext()
      const tone=ctx.createOscillator(),out=ctx.createMediaStreamDestination()
      tone.connect(out);tone.start()
      await ctx.resume()
      return out.stream
    }})
  })
  await page.goto('/')
  await page.locator('#pencil').click()
  await expect(page.locator('.swatch')).toHaveCount(42)
  await page.getByRole('button',{name:'Maroon',exact:true}).click()
  await expect(page.locator('#mix')).toHaveValue('#760f30')
  await page.locator('#mix').fill('#d7e9ef')
  await page.locator('#pad').click()
  await page.locator('#ready').click()
  await page.locator('.place').first().click()
  const edit=async()=>{
    await page.locator('.place').first().click()
    await page.locator('.editAnimal').click()
  }
  await edit()
  await page.locator('#animalSize').fill('25')
  await expect(page.locator('#percent')).toHaveText('25%')
  // Real Safari can record, but its test build on Linux cannot. Any other browser must.
  test.skip(browserName==='webkit'&&await page.evaluate(()=>typeof MediaRecorder==='undefined'),'This WebKit build cannot record sound.')
  await page.locator('#record').click()
  await expect(page.locator('#record')).toContainText('Stop')
  await expect(page.locator('#keep')).toBeVisible({timeout:10000})
  await page.locator('#listen').click()
  await expect(page.locator('#micStatus')).toContainText('Previewing')
  await page.locator('#keep').click()
  await page.locator('#done').click()
  await page.locator('#close').click()
  await page.reload()
  await edit()
  await expect(page.locator('#animalSize')).toHaveValue('25')
  await expect(page.locator('#listen')).toBeEnabled()
  await page.locator('#listen').click()
  await expect(page.locator('#micStatus')).toContainText('Playing')
  await page.locator('#remove').click()
  await page.locator('#remove').click()
  await expect(page.locator('#listen')).toBeDisabled()
})

test('animals stay at the chosen size, greet once per visit and react to petting and feeding',async({page,hasTouch})=>{
  await page.addInitScript(()=>{
    const a={name:'Tiny',size:25,art:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg==',fed:Date.now(),voice:'data:audio/webm;base64,YQ=='}
    const pens=Array.from({length:10},(_,i)=>({kind:i===0?'Meadow':null,keeper:false,animals:i===0?[a]:[]}))
    localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify({pens,pencil:1,meals:0}))
    // Count calls without needing a microphone or physical speakers.
    let calls=0
    Object.defineProperty(window,'Audio',{value:class{
      src=''
      pause(){}
      async play(){
        if(this.src===a.voice)document.body.dataset.calls=String(++calls)
      }
    }})
  })
  await page.goto('/')
  const pic=page.getByAltText('Tiny'),home=page.locator('.place').first()
  await expect(pic).toHaveCSS('animation-name','none')
  await expect(pic).toHaveCSS('transform','matrix(0.25, 0, 0, 0.25, 0, 0)')
  const calls=(n:number)=>expect(page.locator('body')).toHaveAttribute('data-calls',String(n))
  if(!hasTouch){
    const box=(await home.boundingBox())!
    await page.mouse.move(box.x-5,box.y+box.height/2)
    await calls(1)
    await home.hover()
    await calls(1)
    await page.mouse.move(0,0)
    await home.hover()
    await calls(2)
    await home.click()
  }else{
    await home.tap()
    await calls(1)
    await page.locator('#close').tap()
    await home.tap()
  }
  await calls(2)
  const pet=page.locator('.pet')
  if(hasTouch)await pet.tap()
  else await pet.click()
  await expect(page.locator('#petNote')).toContainText('Tiny')
  await calls(3)
  await expect(page.locator('.stat').last()).toContainText('0')
  await page.locator('.feed').click()
  await calls(4)
  await expect(page.locator('.stat').last()).toContainText('1')
  await expect(pic).toHaveCSS('transform','matrix(0.25, 0, 0, 0.25, 0, 0)')
})

test('give a pair a third companion and care for all three after reloading',async({page})=>{
  await page.addInitScript(()=>{
    const art='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='
    const pens=Array.from({length:10},()=>({kind:'Forest',keeper:false,
      animals:['One','Two'].map(name=>({name,art,fed:Date.now()}))}))
    localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify({pens,pencil:20,meals:0}))
  })
  await page.goto('/')
  await expect(page.locator('#zones button')).toHaveCount(5)
  const home=page.locator('.place').first()
  await expect(home).toContainText('2/3')
  await page.locator('#pencil').click()
  await page.locator('#pad').click()
  await page.locator('#name').fill('Three')
  await page.locator('#ready').click()
  await home.click()
  await page.reload()
  await expect(home).toContainText('3/3')
  await expect(home.locator('.trio')).toHaveCount(3)
  await expect(page.getByAltText('Three')).toBeVisible()
  await home.click()
  await expect(page.locator('.feed')).toHaveCount(3)
  await page.locator('.pet').last().click()
  await expect(page.locator('#petNote')).toContainText('Three')
  await page.locator('.feed').last().click()
  await expect(page.locator('.stat').last()).toContainText('1')
})

test('a resident walks inside the fence, keeps its scale and can be renamed',async({page})=>{
  // Take the same long walks every time. The model tests cover random ones.
  await page.addInitScript(()=>{Math.random=()=>.1})
  await page.goto('/')
  await page.locator('#pencil').click()
  const name='A'.repeat(80)
  await page.locator('#name').fill(name)
  await page.locator('#pad').click()
  await page.locator('#ready').click()
  const home=page.locator('.place').first()
  await home.click()
  const img=home.getByAltText(name)
  await expect(img).toBeVisible()
  await expect.poll(()=>home.locator('.animal').evaluate(el=>el.getAnimations().length)).toBe(1)
  const travel=await img.evaluate(pic=>{
    const parent=pic.parentElement!,frame=parent.closest('button')!.getBoundingClientRect()
    const animation=parent.getAnimations()[0]
    animation.pause()
    const duration=Number(animation.effect!.getTiming().duration)
    const xs:number[]=[],ys:number[]=[]
    for(let i=0;i<64;i++){
      animation.currentTime=i*duration/64
      const b=pic.getBoundingClientRect()
      if(b.left<frame.left||b.right>frame.right||b.top<frame.top||b.bottom>frame.bottom)throw Error('Outside enclosure')
      xs.push(b.left);ys.push(b.top)
    }
    animation.play()
    return [(Math.max(...xs)-Math.min(...xs))/frame.width,(Math.max(...ys)-Math.min(...ys))/frame.height]
  })
  expect(travel[0]).toBeGreaterThan(.1)
  await home.click()
  await page.locator('.editAnimal').click()
  await expect(page.locator('#rename')).toHaveValue(name)
  const updated='A long name with <stars> & "moonlight" '.repeat(2).trim()
  await page.locator('#rename').fill(updated)
  await page.locator('#done').click()
  await expect(page.locator('.row')).toContainText(updated)
  await page.reload()
  await expect(home.getByAltText(updated)).toBeVisible()
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect.poll(()=>home.locator('.animal').evaluate(el=>el.getAnimations().length)).toBe(0)
})

test('skip from sunrise through the night and resume an imaginary animal',async({page})=>{
  await page.goto('/')
  const clock=page.locator('#clock')
  await expect(clock).toContainText('Sunrise')
  for(const phase of ['Noon','Sunset','Night']){
    await clock.click()
    await expect(clock).toContainText(phase)
  }
  await page.locator('#zones button').last().click()
  await expect(clock).toContainText('Night')
  await page.locator('#pencil').click()
  await page.getByRole('button',{name:'Mammals',exact:true}).click()
  await page.getByRole('button',{name:'Giraffe',exact:true}).click()
  await expect(page.locator('#ready')).toBeDisabled()
  await page.locator('#pad').click()
  await page.locator('#name').fill('Moonlight')
  await page.getByRole('button',{name:'Fantasy',exact:true}).click()
  await page.getByRole('button',{name:'Cloud dragon',exact:true}).click()
  await page.reload()
  await expect(clock).toContainText('Night')
  await page.locator('#pencil').click()
  await expect(page.getByRole('button',{name:'Cloud dragon',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#ready')).toBeEnabled()
  await expect(page.locator('#name')).toHaveValue('Moonlight')
  await page.locator('#ready').click()
  await page.locator('.place').first().click()
  await expect(page.getByAltText('Moonlight')).toBeVisible()
  await clock.click()
  await expect(clock).toContainText('Sunrise')
})

test('music waits for a tap, rests for voices and recordings, and remembers when it is off',async({page,browserName})=>{
  await page.addInitScript(()=>{
    // Watch the real audio engine. The first context belongs to the music.
    const Real=window.AudioContext
    window.AudioContext=class extends Real{
      constructor(){super();(window as any).musicEngine??=this}
    }
    // A voice that keeps playing until the test lets it finish.
    Object.defineProperty(window,'Audio',{value:class{
      src='';onended?:()=>void
      pause(){}
      async play(){(window as any).voice=this}
    }})
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      const ctx=new Real()
      return ctx.createMediaStreamDestination().stream
    }})
    if(localStorage.length)return
    const a={name:'Tiny',art:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg==',fed:Date.now(),voice:'data:audio/webm;base64,YQ=='}
    const pens=Array.from({length:10},(_,i)=>({kind:i===0?'Meadow':null,keeper:false,animals:i===0?[a]:[]}))
    localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify({pens,pencil:1,meals:0}))
  })
  const state=()=>page.evaluate(()=>(window as any).musicEngine?.state??'silent')
  const button=page.getByRole('button',{name:'Music'})
  await page.goto('/')
  await expect(button).toHaveAttribute('aria-pressed','true')
  expect(await state()).toBe('silent')
  await page.locator('#clock').click()
  await expect.poll(state).toBe('running')
  // An animal speaks, then the music carries on.
  await page.locator('.place').first().click()
  await expect.poll(state).toBe('suspended')
  await page.evaluate(()=>(window as any).voice.onended())
  await expect.poll(state).toBe('running')
  // The voice box stays quiet from the moment it opens until it closes.
  await page.locator('.editAnimal').click()
  await expect.poll(state).toBe('suspended')
  // Real Safari can record, but its test build on Linux cannot. Any other browser must.
  if(browserName!=='webkit'||await page.evaluate(()=>typeof MediaRecorder!=='undefined')){
    await page.locator('#record').click()
    await expect(page.locator('#record')).toContainText('Stop')
    expect(await state()).toBe('suspended')
  }
  await page.locator('#done').click()
  await expect.poll(state).toBe('running')
  await page.locator('#close').click()
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed','false')
  await expect.poll(state).toBe('suspended')
  await page.reload()
  await expect(button).toHaveAttribute('aria-pressed','false')
  await page.locator('#clock').click()
  expect(await state()).toBe('silent')
  await button.click()
  await expect.poll(state).toBe('running')
})

test('offline release starts empty and draws without a server', async ({page}) => {
  const requests: string[] = []
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request.url())
  })
  await page.goto(new URL('../dist/My-Zoo.html', import.meta.url).href)
  await expect(page.locator('#phase')).toHaveText('Sunrise')
  await expect(page.locator('.animal, #starter')).toHaveCount(0)
  await page.locator('#pencil').click()
  await expect(page.locator('#pad')).toBeVisible()
  await page.locator('#pad').click()
  await expect(page.locator('#ready')).toBeEnabled()
  // Save a file, load it back, and check that the page policy lets the game work but blocks the network.
  await page.locator('#ready').click()
  await page.locator('.place').first().click()
  await page.locator('#save').click()
  const download=page.waitForEvent('download')
  await page.locator('#export').click()
  await page.locator('#file').setInputFiles(await (await download).path())
  await page.locator('#accept').click()
  const animal=page.locator('.animal img')
  await expect(animal).toHaveCount(1)
  await expect.poll(()=>animal.evaluate((pic:HTMLImageElement)=>pic.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(()=>new Promise(done=>{
    document.addEventListener('securitypolicyviolation',e=>done(e.effectiveDirective))
    fetch('https://example.invalid/').catch(()=>setTimeout(()=>done('no policy'),500))
  }))).toBe('connect-src')
  expect(requests).toEqual([])
})
