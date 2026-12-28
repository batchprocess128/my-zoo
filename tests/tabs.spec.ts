// @ts-ignore Playwright runs this in Node, but the project has no Node types.
import { readFileSync } from 'node:fs'
import { test, expect as check, type BrowserContext, type Page } from '@playwright/test'

// Safari's engine needs a while to open a second and third tab on test machines.
const expect=check.configure({timeout:15000})

// Several real tabs share one browser's storage here. No tab may lose what another one made:
// it has to end up in the current zoo or in a checkpoint. Every animal and name is made up.
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='
const sound='data:audio/webm;base64,TUFERVVQ'
type Stored={names:string[];keeper:boolean;drawing?:string}
type File={now:Stored;checkpoints:Stored[]}

const stored=(page:Page):Promise<File>=>page.evaluate(()=>{
  const {latest,records}=JSON.parse(JSON.parse(localStorage.getItem('game-studio:draw-zoo:v8')!).states)
  const tell=(z:any)=>({names:z.pens.flatMap((p:any)=>p.animals.map((a:any)=>a.name)).sort(),
    keeper:z.pens[0].keeper,drawing:z.draft?.name})
  return {now:tell(latest),checkpoints:records.map((r:any)=>tell(r.zoo))}
})
const everywhere=async(page:Page)=>{
  const {now,checkpoints}=await stored(page)
  return new Set([now,...checkpoints].flatMap(z=>[...z.names,...z.drawing?[z.drawing+' (drawing)']:[]]))
}
// A tab makes its first save as soon as it has the turn, which can be a moment after it opens.
const begun=(page:Page)=>expect.poll(()=>page.evaluate(()=>localStorage.getItem('game-studio:draw-zoo:v8')!==null)).toBe(true)
// One resident who is always hungry, so a keeper has work to do as soon as there is one.
async function seed(context:BrowserContext,{keeper=false,locks=true,art=dot,room=Infinity}={}){
  await context.route('**/blank',route=>route.fulfill({contentType:'text/html',body:''}))
  for(const game of ['previous-game','christmas-game'])
    await context.route('**/'+game,route=>route.fulfill({contentType:'text/html',path:'tests/'+game+'.html'}))
  // Browsers count everything a site stores. `room` is how many characters fit here.
  if(room<Infinity)await context.addInitScript(room=>{
    const put=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      let used=key.length+String(value).length
      for(let i=0;i<this.length;i++){const other=this.key(i)!;if(other!==key)used+=other.length+this.getItem(other)!.length}
      if(used>room)throw new DOMException('full','QuotaExceededError')
      put.call(this,key,value)
    }
  },room)
  await context.addInitScript(({art,keeper,locks})=>{
    if(!locks)Object.defineProperty(navigator,'locks',{value:undefined})
    localStorage.setItem('game-studio:draw-zoo:holiday','off')
    if(localStorage.getItem('game-studio:draw-zoo:v8'))return
    const pens=Array.from({length:18},(_,i)=>({kind:i<4?'Meadow':null,keeper:keeper&&!i,animals:i?[]:[{name:'Ann',art,fed:0}]}))
    localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify({pens,pencil:1,meals:0}))
  },{art,keeper,locks})
}
async function open(context:BrowserContext,path='/'){
  const page=await context.newPage()
  await page.goto(path)
  // A new tab reloads once if the last one saved on its way out. Let that happen first.
  await page.waitForTimeout(500)
  await expect(page.locator('#clock')).toBeVisible()
  return page
}
// These go through the page itself, so they also reach a tab that is resting or in the background.
const press=(page:Page,selector:string)=>page.evaluate(s=>document.querySelector<HTMLElement>(s)!.click(),selector)
const scribble=(page:Page,x:number)=>page.evaluate(x=>{
  const pad=document.querySelector<HTMLCanvasElement>('#pad')!,box=pad.getBoundingClientRect()
  pad.setPointerCapture=()=>{}
  for(const [type,at] of [['pointerdown',x],['pointermove',x+60],['pointerup',x+60]] as const)
    pad.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,bubbles:true,clientX:box.left+at,clientY:box.top+40}))
},x)
async function sketch(page:Page,name:string,x:number){
  await press(page,'#pencil')
  await expect(page.locator('#undo')).toBeAttached()
  // An earlier drawing loads first.
  await page.waitForTimeout(150)
  await scribble(page,x)
  await page.evaluate(name=>{
    const input=document.querySelector<HTMLInputElement>('#name')!
    input.value=name;input.dispatchEvent(new Event('input',{bubbles:true}))
  },name)
}
async function add(page:Page,name:string,x:number,home=1){
  await sketch(page,name,x)
  await press(page,'#ready')
  await page.evaluate(home=>document.querySelectorAll<HTMLElement>('.place')[home].click(),home)
}
async function saveFile(page:Page):Promise<string>{
  await press(page,'#save')
  const download=page.waitForEvent('download')
  await press(page,'#export')
  const file=await (await download).path()
  await press(page,'#close')
  return readFileSync(file,'utf8')
}
// Ann gets a made-up sound after the last checkpoint, so only the current zoo has it.
async function giveSound(context:BrowserContext,checkpoints=true){
  const first=await open(context)
  await begun(first)
  await first.close()
  const blank=await context.newPage()
  await blank.goto('/blank')
  await blank.evaluate(({sound,checkpoints})=>{
    const key='game-studio:draw-zoo:v8',file=JSON.parse(localStorage.getItem(key)!),states=JSON.parse(file.states)
    states.latest.pens[0].animals[0].voice=file.media.push(sound)-1
    if(!checkpoints)states.records=[]
    localStorage.setItem(key,JSON.stringify({...file,states:JSON.stringify(states)}))
  },{sound,checkpoints})
  await blank.close()
}
async function removeSound(page:Page){
  await press(page,'.place')
  await page.getByRole('button',{name:'Name, size & voice'}).first().click()
  await page.locator('#remove').click()
  await page.getByRole('button',{name:'Confirm removal'}).click()
  await press(page,'#close')
}
const resting=(page:Page)=>expect(page.locator('#away')).toBeVisible()
const playing=async(page:Page)=>{
  await expect(page.locator('#clock')).toBeVisible()
  await expect(page.locator('#away')).toBeHidden()
}
// A tab reloads when it catches up, so a poll may ask at the wrong moment.
const shown=(page:Page)=>page.locator('.place img').evaluateAll(all=>all.map(i=>(i as HTMLImageElement).alt).sort()).catch(()=>[])

for(const locks of [true,false])test.describe(locks?'with Web Locks':'without Web Locks',()=>{
  test.beforeEach(({context})=>seed(context,{keeper:true,locks}))

  test('a keeper in a tab left open does not undo what the next tab made',async({context})=>{
    const first=await open(context),second=await open(context)
    await add(second,'Bea',40)
    await sketch(second,'Cat',120)
    await press(second,'#close')
    // Long enough for the first tab's keeper to look for hungry animals.
    await first.waitForTimeout(3600)
    await press(first,'#clock')
    await expect.poll(()=>stored(second)).toMatchObject({now:{names:['Ann','Bea'],keeper:true,drawing:'Cat'}})
    await second.close();await first.close()
    const later=await open(context)
    expect(await shown(later)).toEqual(['Ann','Bea'])
    await expect(later.locator('#task')).toContainText('Your drawing is waiting')
  })

  test('the turn moves back and forth with the drawing',async({context})=>{
    const first=await open(context)
    await sketch(first,'Cat',40)
    const second=await open(context)
    await resting(first)
    await expect(first.locator('#awayNote')).toContainText('Everything you made here is safe')
    await playing(second)
    await expect(second.locator('#task')).toContainText('Your drawing is waiting')
    await add(second,'Bea',160)
    await first.locator('#here').click()
    await resting(second)
    await playing(first)
    await expect.poll(()=>shown(first)).toEqual(['Ann','Bea'])
    await sketch(first,'Dee',80)
    await second.locator('#here').click()
    await resting(first)
    await expect(second.locator('#task')).toContainText('Your drawing is waiting')
    expect((await stored(second)).now).toMatchObject({names:['Ann','Bea'],drawing:'Dee'})
    // An orderly swap needs no rescue. The one checkpoint per new animal is all there is.
    expect((await stored(second)).checkpoints.map(c=>c.names)).toEqual([['Ann','Bea'],['Ann']])
  })

  test('tabs that open and play at the same moment keep both zoos',async({context})=>{
    const tabs=await Promise.all([open(context),open(context),open(context)])
    await Promise.all(tabs.map((tab,i)=>add(tab,['Bea','Cat','Dee'][i],40+i*60,i+1)))
    await expect.poll(async()=>(await Promise.all(tabs.map(t=>t.locator('#away').isVisible()))).filter(x=>!x).length).toBe(1)
    await expect.poll(()=>everywhere(tabs[0])).toEqual(new Set(['Ann','Bea','Cat','Dee']))
  })
})

test.describe('work in a tab that lost its turn',()=>{
  test.beforeEach(({context})=>seed(context))

  test('a checkpoint made there does not replace the zoo',async({context})=>{
    const first=await open(context)
    await press(first,'#save')
    const second=await open(context)
    await add(second,'Bea',40)
    await press(first,'#checkpoint')
    await first.waitForTimeout(300)
    expect((await stored(second)).now.names).toEqual(['Ann','Bea'])
  })

  test('an animal placed there becomes a checkpoint',async({context})=>{
    const first=await open(context)
    await sketch(first,'Bea',40)
    await press(first,'#ready')
    const second=await open(context)
    await add(second,'Cat',160)
    await first.evaluate(()=>document.querySelectorAll<HTMLElement>('.place')[2].click())
    await expect.poll(()=>everywhere(second)).toEqual(new Set(['Ann','Bea','Cat']))
    expect((await stored(second)).now.names).toEqual(['Ann','Cat'])
  })

  test('a line finished there is kept next to the drawing it belongs to',async({context})=>{
    const first=await open(context)
    await sketch(first,'Cat',40)
    const second=await open(context)
    await add(second,'Bea',160)
    await scribble(first,240)
    await expect.poll(()=>everywhere(second)).toEqual(new Set(['Ann','Bea','Cat (drawing)']))
    expect((await stored(second)).now).toMatchObject({names:['Ann','Bea'],drawing:undefined})
    // The tab with the turn shows it, and can open it.
    await second.locator('#save').click()
    const row=second.locator('.row',{hasText:'From another tab'})
    await expect(row).toContainText('Drawing')
    await row.getByRole('button',{name:'Restore'}).click()
    await second.locator('#accept').click()
    await expect(second.locator('#task')).toContainText('Your drawing is waiting')
    expect((await stored(second)).checkpoints.some(c=>c.names.includes('Bea'))).toBe(true)
  })

  test('a name still being typed is saved before the turn moves on',async({context})=>{
    const first=await open(context)
    await first.locator('.place').first().click()
    await first.locator('.editAnimal').click()
    await first.locator('#rename').evaluate((input:HTMLInputElement)=>{
      input.value='Ann Marie';input.dispatchEvent(new Event('input',{bubbles:true}))
    })
    const second=await open(context)
    await resting(first)
    await expect.poll(()=>shown(second)).toEqual(['Ann Marie'])
  })

  test('the zoo can be saved as a file before playing here',async({context})=>{
    const first=await open(context)
    await sketch(first,'Cat',40)
    const second=await open(context)
    await add(second,'Bea',160)
    await resting(first)
    await first.keyboard.press('Escape')
    await resting(first)
    const download=first.waitForEvent('download')
    await first.locator('#keepFile').click()
    const file=await (await download).path()
    await first.locator('#here').click()
    await expect.poll(()=>shown(first)).toEqual(['Ann','Bea'])
    // The file is the zoo that this tab was showing.
    await first.locator('#save').click()
    await first.locator('#file').setInputFiles(file)
    await expect(first.locator('#contents')).toContainText('1 animal and 0 meals plus a drawing in progress')
  })

  test('a full browser says so and asks before leaving a zoo behind',async({context})=>{
    const first=await open(context)
    await begun(first)
    await first.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}})
    await sketch(first,'Cat',40)
    await expect(first.locator('#toast')).toContainText('Autosave unavailable')
    const second=await open(context)
    await add(second,'Bea',160)
    await resting(first)
    await expect(first.locator('#awayNote')).toContainText('Save a file first')
    await first.locator('#here').click()
    await expect(first.locator('#awayNote')).toContainText('not saved yet')
    // The tab keeps checking for room, and the question stays up meanwhile.
    await first.waitForTimeout(3500)
    await expect(first.locator('#awayNote')).toContainText('not saved yet')
    await resting(first)
    await first.locator('#here').click()
    await expect.poll(()=>shown(first)).toEqual(['Ann','Bea'])
  })
})

test('a last save that arrives after the turn is still picked up',async({context})=>{
  await seed(context)
  const first=await open(context)
  await first.locator('.place').first().click()
  await first.locator('.editAnimal').click()
  await first.locator('#rename').evaluate((input:HTMLInputElement)=>{
    input.value='Ann Marie';input.dispatchEvent(new Event('input',{bubbles:true}))
  })
  // Browsers pass on locks and storage separately. Here the zoo takes longer than the turn.
  const second=await context.newPage()
  await second.addInitScript(()=>{
    const get=Storage.prototype.getItem,early=localStorage.getItem('game-studio:draw-zoo:v8')
    Storage.prototype.getItem=function(k){return k.endsWith('v8')&&!(window as any).arrived?early:get.call(this,k)}
    window.addEventListener('storage',e=>{if(e.key?.endsWith('v8')&&!(window as any).arrived)e.stopImmediatePropagation()},true)
  })
  await second.goto('/')
  await resting(first)
  await second.waitForTimeout(400)
  expect(await shown(second)).toEqual(['Ann'])
  await second.evaluate(()=>{
    (window as any).arrived=true
    window.dispatchEvent(new StorageEvent('storage',{key:'game-studio:draw-zoo:v8'}))
  })
  await expect.poll(()=>shown(second)).toEqual(['Ann Marie'])
  await expect(second.locator('#panel')).toBeHidden()
  expect((await stored(first)).checkpoints).toHaveLength(1)
})

test('a page that is closing saves nothing when its lock ends',async({context})=>{
  await seed(context)
  const page=await open(context)
  await begun(page)
  await page.locator('.place').first().click()
  await page.locator('.editAnimal').click()
  const name=await page.evaluate(async()=>{
    const input=document.querySelector<HTMLInputElement>('#rename')!
    input.value='Ann Marie';input.dispatchEvent(new Event('input',{bubbles:true}))
    // Safari ends the lock of a closing page. Here the page hears that it is closing, then loses it.
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    await navigator.locks.request('game-studio:draw-zoo:turn',{steal:true},()=>{})
    await new Promise(done=>setTimeout(done,300))
    return JSON.parse(JSON.parse(localStorage.getItem('game-studio:draw-zoo:v8')!).states).latest.pens[0].animals[0].name
  })
  expect(name).toBe('Ann')
})

test('a tab that never hears about the next one still gives up its turn',async({context})=>{
  await seed(context)
  const first=await context.newPage()
  // Asleep: no messages and no timers reach it. Only its lock can tell it.
  await first.addInitScript(()=>{
    const listen=window.addEventListener.bind(window)
    window.addEventListener=((type:string,...rest:[any])=>{if(type!=='storage')listen(type,...rest)}) as typeof window.addEventListener
    window.setInterval=(()=>0) as unknown as typeof setInterval
  })
  await first.goto('/')
  await begun(first)
  const second=await open(context)
  await add(second,'Bea',40)
  await resting(first)
  await expect.poll(()=>stored(second)).toMatchObject({now:{names:['Ann','Bea']}})
})

test('a save that lands between another tab’s check and its save is found and kept',async({context})=>{
  await seed(context,{locks:false})
  const first=await open(context)
  await sketch(first,'Cat',40)
  await press(first,'#ready')
  // The first tab sees storage as it was before the second tab opened, for one save.
  await first.evaluate(()=>{
    const past=new Map(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem
    window.addEventListener('storage',e=>{if((window as any).late!==2)e.stopImmediatePropagation()},true)
    Storage.prototype.getItem=function(k){return (window as any).late===2?get.call(this,k):past.get(k)??null}
    Storage.prototype.setItem=function(k,v){set.call(this,k,v);past.set(k,v)}
  })
  const second=await open(context)
  await add(second,'Bea',160)
  await first.evaluate(()=>document.querySelectorAll<HTMLElement>('.place')[2].click())
  await first.evaluate(()=>{(window as any).late=2})
  await expect.poll(()=>stored(second)).toMatchObject({now:{names:['Ann','Bea']}})
  await expect.poll(()=>everywhere(second)).toEqual(new Set(['Ann','Bea','Cat']))
  await second.close();await first.close()
  const later=await open(context)
  expect(await shown(later)).toEqual(['Ann','Bea'])
})

// These published games know nothing about turns. They save whatever they have. Both files are
// unchanged copies of docs/index.html: previous-game at 5bfac5a and christmas-game at c222472.
test('the game says so when storage is too full to protect the zoo',async({context})=>{
  // The zoo from the first version of the game is still there too, so this fits two of the picture and not three.
  await seed(context,{room:170000,art:'data:image/png;base64,'+'A'.repeat(60000)})
  const page=await open(context)
  await expect(page.locator('#title')).toHaveText('Storage is almost full')
  await press(page,'#save')
  await expect(page.locator('#contents')).toContainText('not enough room left to protect it')
  await press(page,'#close')
  await expect(page.locator('#save')).toHaveCSS('background-color','rgb(255, 177, 128)')
  // Saying it once is enough, and the zoo is still saved.
  await press(page,'#clock')
  await expect(page.locator('#panel')).toBeHidden()
  expect((await stored(page)).now.names).toEqual(['Ann'])
})

for(const game of ['previous-game','christmas-game'])test.describe('next to the '+game.replace('-',' '),()=>{
  test('its keeper cannot undo a newer zoo, even after the new tab closes',async({context})=>{
    await seed(context,{keeper:true})
    const old=await open(context,'/'+game),page=await open(context)
    await add(page,'Bea',40)
    await sketch(page,'Reindeer',120)
    await press(page,'#close')
    await page.close()
    for(let i=0;i<5;i++)await press(old,'#clock')
    expect((await stored(old)).now.names).toEqual(['Ann'])
    const later=await open(context)
    expect(await shown(later)).toEqual(['Ann','Bea'])
    await expect(later.locator('#task')).toContainText('Your drawing is waiting')
    // Nothing in the old tab was new, so there is no second zoo to ask about.
    await expect(later.locator('#panel')).toBeHidden()
    // With both open, the newer zoo goes straight back on file.
    await press(old,'#clock')
    await expect.poll(()=>stored(later)).toMatchObject({now:{names:['Ann','Bea'],drawing:'Reindeer'}})
  })

  test('two different zoos are both kept, and the player can choose',async({context})=>{
    await seed(context)
    const old=await open(context,'/'+game),page=await open(context)
    await add(page,'Bea',40)
    await page.close()
    await add(old,'Cat',160)
    await old.close()
    const later=await open(context)
    expect(await shown(later)).toEqual(['Ann','Bea'])
    await expect(later.locator('#title')).toHaveText('You have two zoos!')
    await later.locator('#other').click()
    await later.locator('.row',{hasText:'From another tab'}).getByRole('button',{name:'Restore'}).click()
    await later.locator('#accept').click()
    await expect.poll(()=>shown(later)).toEqual(['Ann','Cat'])
    expect((await stored(later)).checkpoints.map(c=>c.names)).toContainEqual(['Ann','Bea'])
  })

  test('drawing there takes one checkpoint, not one for every line',async({context})=>{
    await seed(context)
    const old=await open(context,'/'+game),page=await open(context)
    await add(page,'Bea',40)
    await add(page,'Dee',100,2)
    const before=(await stored(page)).checkpoints
    expect(before).toHaveLength(3)
    await sketch(old,'Cat',160)
    for(const x of [200,240,280,320]){
      await scribble(old,x)
      // The newer zoo goes back on file each time.
      await expect.poll(async()=>(await stored(page)).now.names).toEqual(['Ann','Bea','Dee'])
    }
    // Quick lines as well. The old tab then saves again before it hears what this one saved.
    await old.evaluate(async()=>{
      const pad=document.querySelector<HTMLCanvasElement>('#pad')!,box=pad.getBoundingClientRect()
      for(let i=0;i<24;i++){
        for(const [type,x] of [['pointerdown',40+i*9],['pointermove',70+i*9],['pointerup',70+i*9]] as const)
          pad.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,bubbles:true,clientX:box.left+x,clientY:box.top+30+i*5}))
        await new Promise(done=>setTimeout(done,[2,8,20,45][i%4]))
      }
    })
    // All of the player's own checkpoints are still there.
    await expect(async()=>{
      const {now,checkpoints}=await stored(page)
      expect(now.names).toEqual(['Ann','Bea','Dee'])
      expect(checkpoints).toHaveLength(4)
      expect(checkpoints[0]).toMatchObject({names:['Ann'],drawing:'Cat'})
      expect(checkpoints.slice(1)).toEqual(before)
    }).toPass({timeout:5000})
  })

  // A checkpoint restored there is saved to a file whole, with anything this game had tucked inside it.
  test('files saved there hold only what the player can see',async({context})=>{
    await seed(context)
    const early=await open(context)
    await begun(early)
    const old=await open(context,'/'+game)
    await early.close()
    await giveSound(context)
    const page=await open(context)
    await press(page,'#clock')
    await page.close()
    // The older copy never heard it, and makes another zoo. That one has a checkpoint too.
    await add(old,'Cat',160)
    await old.close()
    const later=await open(context)
    await expect(later.locator('#title')).toHaveText('A sound is waiting')
    await later.locator('#bring').click()
    await later.close()

    const last=await open(context,'/'+game)
    expect(await saveFile(last)).toContain(sound)
    await removeSound(last)
    const seen=[await saveFile(last)]
    await press(last,'#save')
    const storage=await last.evaluate(()=>({...localStorage})),rows=await last.locator('.restore').count()
    expect(rows).toBeGreaterThan(1)
    for(let i=0;i<rows;i++){
      // Restoring one changes the others, so start again from the same storage each time.
      await last.evaluate(storage=>{for(const key in storage)localStorage.setItem(key,storage[key])},storage)
      await last.reload()
      await press(last,'#save')
      await last.locator('.restore').nth(i).click()
      await last.locator('#accept').click()
      const sounds=await last.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('game-studio:draw-zoo:v8')!).states)
        .latest.pens.flatMap((p:any)=>p.animals).filter((a:any)=>a.voice!==undefined).length)
      const file=await saveFile(last)
      // A checkpoint that shows the sound may hold it. The game says so when someone removes it.
      if(!sounds)expect(file).not.toContain(sound)
      seen.push(file)
    }
    expect(seen.some(file=>!file.includes(sound))).toBe(true)
    for(const file of seen)expect(['draft','meals','minutes','pencil','pens']).toEqual(expect.arrayContaining(Object.keys(JSON.parse(file))))
  })

  for(const matching of [true,false])test(`a sound removed there stays out until the player brings it back, ${matching?'with':'without'} a matching checkpoint`,async({context})=>{
    await seed(context)
    await giveSound(context,matching)
    const page=await open(context)
    await press(page,'#clock')
    await page.close()
    const remove=async()=>{
      const old=await open(context,'/'+game)
      expect(await saveFile(old)).toContain(sound)
      await removeSound(old)
      expect(await saveFile(old)).not.toContain(sound)
      await old.close()
    }
    const holds=(page:Page,key='')=>page.evaluate(([sound,key])=>Object.keys(localStorage)
      .filter(k=>k.startsWith('game-studio:draw-zoo:v8'+key)&&localStorage.getItem(k)!.includes(sound)),[sound,key])
    await remove()
    const later=await open(context)
    // It asks each time until the player chooses. Closing the question changes nothing.
    for(let i=0;i<2;i++){
      await expect(later.locator('#title')).toHaveText('A sound is waiting')
      await expect(later.locator('#contents')).toContainText('Ann')
      await press(later,'#close')
      await press(later,'#clock')
      expect(await saveFile(later)).not.toContain(sound)
      // Only the private notes have it. Everything that an older copy reads is silent.
      expect(await holds(later)).toEqual(['game-studio:draw-zoo:v8:notes'])
      await later.reload()
    }
    await later.locator('#bring').click()
    await expect(later.locator('#toast')).toHaveText('The sound is back!')
    expect(await saveFile(later)).toContain(sound)
    await later.close()

    await remove()
    const last=await open(context)
    await last.locator('#forget').click()
    expect(await holds(last)).toHaveLength(1)
    await last.locator('#forget').click()
    expect(await holds(last)).toEqual([])
    await last.reload()
    await begun(last)
    await last.waitForTimeout(500)
    await expect(last.locator('#panel')).toBeHidden()
  })

  test('a sound removed there leaves a tab that is still open',async({context})=>{
    await seed(context)
    await giveSound(context)
    const page=await open(context)
    await press(page,'#clock')
    const old=await open(context,'/'+game)
    await removeSound(old)
    await expect(page.locator('#title')).toHaveText('A sound is waiting')
    await press(page,'#close')
    expect(await saveFile(page)).not.toContain(sound)
    await press(page,'#save')
    await expect(page.locator('#contents')).toContainText('A sound is waiting')
  })

  for(const room of [150000,300000])test(`a large drawing survives it when only ${room} characters fit`,async({context})=>{
    await seed(context,{room})
    const first=await open(context)
    await begun(first)
    await first.close()
    const old=await open(context,'/'+game),page=await open(context)
    await page.evaluate(()=>{HTMLCanvasElement.prototype.toDataURL=()=>'data:image/png;base64,'+'A'.repeat(90000)})
    await sketch(page,'Reindeer',120)
    await press(page,'#close')
    await expect(page.locator('#panel')).toBeHidden()
    await page.close()
    await press(old,'#clock')
    expect((await stored(old)).now.drawing).toBeUndefined()
    await old.close()
    const later=await open(context)
    await expect(later.locator('#task')).toContainText('Your drawing is waiting')
    expect(JSON.parse(await saveFile(later)).draft).toMatchObject({name:'Reindeer',art:'data:image/png;base64,'+'A'.repeat(90000)})
  })

  test('playing on there and coming back carries on from it',async({context})=>{
    await seed(context)
    const page=await open(context)
    await add(page,'Bea',40)
    const old=await open(context,'/'+game)
    await add(old,'Cat',160)
    await old.close()
    await page.bringToFront()
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await expect.poll(()=>shown(page)).toEqual(['Ann','Bea','Cat'])
    await expect(page.locator('#panel')).toBeHidden()
  })
})
