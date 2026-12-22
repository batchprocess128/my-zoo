import { test, expect, type Page } from '@playwright/test'

// These tests protect the promises the game makes to families.
// Every sound, drawing and name here is made up.
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='
const oneAnimal=(animal:object)=>({
  pencil:1,meals:0,
  pens:Array.from({length:18},(_,i)=>({kind:i?null:'Lagoon',keeper:false,animals:i?[]:[{name:'Pip',art:dot,fed:Date.now(),...animal}]}))
})
const stored=(page:Page)=>page.evaluate(()=>JSON.stringify(localStorage))
async function draw(page:Page){
  await page.locator('#pencil').click()
  await page.locator('#pad').click()
  await page.locator('#ready').click()
  await page.locator('.place').first().click()
}
async function load(page:Page,text:string){
  await page.locator('#save').click()
  await page.locator('#file').evaluate((input:HTMLInputElement,text)=>{
    const files=new DataTransfer()
    files.items.add(new File([text],'zoo.json',{type:'application/json'}))
    input.files=files.files
    input.dispatchEvent(new Event('change'))
  },text)
}
async function openVoiceBox(page:Page){
  await page.locator('.place').first().click()
  await page.locator('.editAnimal').click()
}
// Replace the microphone with a quiet tone and remember every track it hands out.
async function fakeMicrophone(page:Page,browserName:string){
  await page.addInitScript(()=>{
    const mic={answer:'allow',asked:0,tracks:[] as MediaStreamTrack[],allow:()=>{}}
    ;(window as any).mic=mic
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      mic.asked++
      if(mic.answer==='deny')throw new DOMException('Denied','NotAllowedError')
      if(mic.answer==='wait')await new Promise<void>(done=>{mic.allow=done})
      const ctx=new AudioContext(),tone=ctx.createOscillator(),out=ctx.createMediaStreamDestination()
      tone.connect(out);tone.start()
      await ctx.resume()
      mic.tracks.push(...out.stream.getTracks())
      return out.stream
    }})
  })
  await page.goto('/')
  // Real Safari can record, but its test build on Linux cannot. Any other browser must.
  test.skip(browserName==='webkit'&&await page.evaluate(()=>typeof MediaRecorder==='undefined'),'This WebKit build cannot record sound.')
}
const microphone=(page:Page)=>page.evaluate(()=>{
  const {asked,tracks}=(window as any).mic
  return {asked,live:tracks.filter((t:MediaStreamTrack)=>t.readyState==='live').length}
})
const answer=(page:Page,reply:'allow'|'deny'|'wait')=>page.evaluate(r=>{(window as any).mic.answer=r},reply)

test('the microphone waits for Record and turns off when a child cancels, looks away or leaves',async({page,browserName})=>{
  await fakeMicrophone(page,browserName)
  await draw(page)
  await openVoiceBox(page)
  const record=page.locator('#record'),status=page.locator('#micStatus')
  expect(await microphone(page)).toEqual({asked:0,live:0})
  // Cancel first, then let a slow permission answer arrive.
  await answer(page,'wait')
  await record.click()
  await expect(record).toHaveText('Cancel')
  await record.click()
  await expect(status).toHaveText('Canceled.')
  await page.evaluate(()=>(window as any).mic.allow())
  await expect.poll(()=>page.evaluate(()=>(window as any).mic.tracks.length)).toBe(1)
  await expect.poll(()=>microphone(page)).toEqual({asked:1,live:0})
  await expect(record).toHaveText('● Record')
  // Switch to another tab or app.
  await answer(page,'allow')
  await record.click()
  await expect(record).toHaveText('■ Stop')
  expect(await microphone(page)).toEqual({asked:2,live:1})
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(status).toHaveText('Microphone off.')
  expect(await microphone(page)).toEqual({asked:2,live:0})
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:false,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('#keep')).toBeHidden()
  // Close the voice box in the middle of a recording.
  await record.click()
  await expect(record).toHaveText('■ Stop')
  await page.locator('#done').click()
  expect(await microphone(page)).toEqual({asked:3,live:0})
  expect(await stored(page)).not.toContain('data:audio')
})

test('a recording stays out of the zoo until a child keeps it',async({page,browserName})=>{
  await fakeMicrophone(page,browserName)
  await draw(page)
  await openVoiceBox(page)
  const record=page.locator('#record'),status=page.locator('#micStatus'),keep=page.locator('#keep')
  await answer(page,'deny')
  await record.click()
  await expect(status).toContainText('Ask a grown-up')
  await answer(page,'allow')
  const take=async()=>{
    await record.click()
    await expect(record).toHaveText('■ Stop')
    await page.waitForTimeout(400)
    await record.click()
    await expect(keep).toBeVisible()
    expect((await microphone(page)).live).toBe(0)
  }
  await take()
  expect(await stored(page)).not.toContain('data:audio')
  await page.locator('#discard').click()
  await expect(status).toHaveText('Recording discarded.')
  await expect(keep).toBeHidden()
  await expect(page.locator('#listen')).toBeDisabled()
  await page.locator('#done').click()
  expect(await stored(page)).not.toContain('data:audio')
  await page.locator('.editAnimal').click()
  await take()
  await keep.click()
  await expect(status).toHaveText('Sound saved!')
  expect(await stored(page)).toContain('data:audio')
})

test('a file that is not a zoo is refused and leaves the current zoo alone',async({page})=>{
  await page.goto('/')
  await draw(page)
  const residents=()=>page.locator('.animal img').evaluateAll(all=>(all as HTMLImageElement[]).map(({alt,src})=>({alt,src})))
  await expect(page.locator('.animal')).toHaveCount(1)
  const before=await residents()
  expect(before).toEqual([{alt:'Saltwater crocodile',src:expect.stringContaining('data:image/png;base64,')}])
  // The picture says it is 12,000 pixels wide and tall. Unpacked, it could overwhelm a tablet.
  const huge='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAALuAAAC7gAQAAAAA='
  const refused:Record<string,string>={
    'words':'Not a zoo',
    'another game':JSON.stringify({score:12}),
    'a huge picture':JSON.stringify(oneAnimal({art:huge})),
    'a picture from the internet':JSON.stringify(oneAnimal({art:'https://example.invalid/pip.png'}))
  }
  for(const [what,text] of Object.entries(refused)){
    await load(page,text)
    await expect(page.locator('#error'),what).toHaveText('Choose a zoo file you saved in this game.')
    await expect(page.locator('#accept'),what).toHaveCount(0)
    await page.locator('#close').click()
    expect(await residents(),what).toEqual(before)
  }
  await page.reload()
  await expect(page.locator('.animal')).toHaveCount(1)
  expect(await residents()).toEqual(before)
})

test('a name full of code is only a name',async({page})=>{
  await page.goto('/')
  const name='<img src=x onerror="window.tricked=true">'
  await load(page,JSON.stringify(oneAnimal({name})))
  await page.locator('#accept').click()
  await page.locator('.place').first().click()
  await expect(page.locator('#contents')).toContainText(name)
  expect(await page.evaluate(()=>(window as any).tricked)).toBeUndefined()
})

test('a full browser warns the player and a file still saves the zoo',async({page})=>{
  await page.goto('/')
  await page.evaluate(()=>{
    Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}
  })
  await draw(page)
  await expect(page.locator('.animal')).toHaveCount(1)
  await page.locator('#save').click()
  await expect(page.locator('#contents')).toContainText('Autosave is off. Save a file before you leave.')
  await page.locator('#checkpoint').click()
  await expect(page.locator('#error')).toHaveText('No room for a checkpoint. Use Save a file.')
  const download=page.waitForEvent('download')
  await page.locator('#export').click()
  const file=await download
  expect(file.suggestedFilename()).toMatch(/^My-Zoo-[\dTZ-]+\.json$/)
  await page.reload()
  await expect(page.locator('.animal')).toHaveCount(0)
  await page.locator('#save').click()
  await page.locator('#file').setInputFiles(await file.path())
  await page.locator('#accept').click()
  await expect(page.locator('.animal')).toHaveCount(1)
})

test('Fill colors a closed shape, stays inside the lines and can be undone',async({page})=>{
  await page.goto('/')
  await page.locator('#pencil').click()
  const pad=page.locator('#pad')
  await pad.scrollIntoViewIfNeeded()
  const box=(await pad.boundingBox())!
  const at=(x:number,y:number)=>[box.x+box.width*x,box.y+box.height*y] as const
  await page.mouse.move(...at(.3,.3))
  await page.mouse.down()
  for(const [x,y] of [[.6,.3],[.6,.7],[.3,.7],[.3,.3]])await page.mouse.move(...at(x,y),{steps:6})
  await page.mouse.up()
  const color=(x:number,y:number)=>pad.evaluate((c:HTMLCanvasElement,[x,y])=>
    [...c.getContext('2d')!.getImageData(c.width*x,c.height*y,1,1).data],[x,y])
  await page.locator('#mix').fill('#ff8800')
  await page.getByRole('button',{name:'Fill',exact:true}).click()
  await page.mouse.click(...at(.45,.5))
  expect(await color(.45,.5)).toEqual([255,136,0,255])
  expect(await color(.32,.35)).toEqual([255,136,0,255])
  expect(await color(.8,.5)).toEqual([0,0,0,0])
  await page.locator('#undo').click()
  expect(await color(.45,.5)).toEqual([0,0,0,0])
  await page.locator('#redo').click()
  expect(await color(.45,.5)).toEqual([255,136,0,255])
  await page.getByRole('button',{name:'Erase',exact:true}).click()
  await page.mouse.click(...at(.45,.5))
  expect(await color(.45,.5)).toEqual([0,0,0,0])
})
