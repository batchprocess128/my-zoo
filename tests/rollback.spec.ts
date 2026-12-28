// @ts-ignore Playwright runs this in Node, but the project has no Node types.
import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

// Undoing a release puts an older game in front of newer zoos. That is safe only if the older game opens
// everything the newer one saves and gives it all back. Sharing a save slot proves nothing: a game can refuse
// the zoo it finds there and write an empty one over it.
// check-release.sh names two packaged games. Any other run checks this code against the live game, so a change
// that couldn't be undone shows up before it is merged.
// Every animal, name and sound here is made up.
declare const process:{env:Record<string,string|undefined>}
const newer=process.env.NEWER_GAME
const olderFile=process.env.OLDER_GAME??'docs/index.html'
const older:string=readFileSync(olderFile,'utf8')
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='

test.describe.configure({mode:'parallel'})
test.skip(!newer&&!!process.env.GITHUB_HEAD_REF?.startsWith('rollback/'),'check-release.sh compares the two real games instead.')
test.beforeEach(async({page,browserName},info)=>{
  test.slow()
  // check-release.sh reads this back, to be sure the right two games were compared.
  info.annotations.push({type:'compared',description:newer+' '+olderFile})
  expect(browserName).toBe(info.project.name==='safari'?'webkit':'chromium')
  page.setDefaultTimeout(10000)
  // Hold the zoo's clock still, so the time of day can be compared to the minute.
  await page.addInitScript(()=>{performance.now=()=>0})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.route('**/newer-game',route=>route.fulfill({contentType:'text/html',path:newer}))
  await page.route('**/blank',route=>route.fulfill({contentType:'text/html',body:''}))
})
const newerGame=newer?'/newer-game':'/'
// Replace this browser's storage while no game is open to write over it.
async function store(page:Page,items:Record<string,string>={}){
  await page.goto('/blank')
  await page.evaluate(items=>{localStorage.clear();for(const key in items)localStorage.setItem(key,items[key])},items)
}

type Drawing={name:string;art:string;guide?:boolean;template?:string;newer?:unknown}
type Saved={drawing?:Drawing;[part:string]:unknown}
type Everything=Saved&{checkpoints:(Saved&{time:string})[]}
// A game may start with a question, such as what to do about a second zoo. Close it first. Nothing is chosen yet, so
// whatever it asks about still counts as a change.
async function openSaves(page:Page){
  await expect(async()=>{
    if(await page.locator('#panel').isVisible())await page.locator('#close').click({timeout:1000})
    await page.locator('#save').click({timeout:1000})
  }).toPass({timeout:10000})
}
// All of what a player gets from "Save a file". Opening that window also makes any copy of the game save.
async function saveFile(page:Page){
  await openSaves(page)
  const download=page.waitForEvent('download')
  await page.locator('#export').click()
  const file:string=await (await download).path()
  await page.locator('#close').click()
  const {draft,...rest}=JSON.parse(readFileSync(file,'utf8'))
  return {file,saved:{...rest,drawing:draft} as Saved}
}
// The zoo and every checkpoint. The list shows only counts, so restore each one and look inside.
async function everything(page:Page,address:string):Promise<Everything>{
  const {saved}=await saveFile(page)
  const storage=await page.evaluate(()=>({...localStorage}))
  await openSaves(page)
  const count=await page.locator('.restore').count()
  const checkpoints:Everything['checkpoints']=[]
  for(let i=0;i<count;i++){
    // Restoring one changes the others, so start again from the same storage each time.
    await store(page,storage)
    await page.goto(address)
    await openSaves(page)
    const time=await page.locator('.row small').nth(i).innerText()
    await page.locator('.restore').nth(i).click()
    await page.locator('#accept').click()
    checkpoints.push({time,...(await saveFile(page)).saved})
  }
  await store(page,storage)
  await page.goto(address)
  return {...saved,checkpoints}
}

function same(a:unknown,b:unknown){
  try{expect(a).toEqual(b);return true}catch{return false}
}
// Which parts differ. Something added counts too: whatever a game tucks inside a checkpoint, an older game saves to
// a file once the player restores it there, even a recording that was removed.
const changed=(before:Saved,after:Saved)=>[...new Set([...Object.keys(before),...Object.keys(after)])]
  .filter(part=>!same(after[part],before[part])).sort().join(', ')
// An older game can't show a guide it has never heard of, and the newer game leaves itself a note about it.
// The older game may drop that note, and nothing else. It must be back when the player is.
function asThere(before:Everything,there:Everything):Everything{
  const plain=<T extends Saved>(zoo:T,after?:Saved):T=>{
    if(!zoo.drawing||after?.drawing?.newer)return zoo
    const {newer,...drawing}=zoo.drawing
    return {...zoo,drawing}
  }
  return {...plain(before,there),checkpoints:before.checkpoints.map((one,i)=>plain(one,there.checkpoints[i]))}
}
// Go from the newer game to an older one and back. Say what a player would find changed, or nothing.
async function loss(page:Page,html:string,before:Everything){
  await page.route('**/older-game',route=>route.fulfill({contentType:'text/html',body:html}))
  let there
  try{await page.goto('/older-game');there=await everything(page,'/older-game')}catch{return 'the older game does not work'}
  const damage=changed(asThere(before,there),there)
  if(damage)return 'the older game changes '+damage
  await page.goto(newerGame)
  const after=changed(before,await everything(page,newerGame))
  return after&&'coming back changes '+after
}

async function startDrawing(page:Page,guide:string,name=guide){
  await page.locator('#pencil').click()
  const button=page.locator(`[data-template="${guide}"]`)
  for(const group of await page.locator('[data-group]').all()){if(await button.isVisible())break;await group.click()}
  await button.click()
  await page.locator('#pad').click({position:{x:90,y:60}})
  await expect(page.locator('#ready')).toBeEnabled()
  await page.locator('#name').fill(name)
  await page.locator('#close').click()
}
const guides=(page:Page)=>page.locator('[data-template]').evaluateAll(all=>all.map(b=>(b as HTMLElement).dataset.template!))
async function makeCheckpoint(page:Page){
  await page.locator('#save').click()
  await page.locator('#checkpoint').click()
  await expect(page.locator('#checkpoint')).toContainText('Checkpoint saved')
  await page.locator('#close').click()
}
// With 18 homes: every kind the newer game offers, 53 of the 54 animals, the smallest and largest sizes, each kind
// of sound and keepers. One checkpoint is older than the drawing in progress. Two more differ only in time of day.
// None of them is at 6 AM, which a game shows when it has forgotten the time.
async function makeZoo(page:Page,homesUsed=18){
  await store(page)
  await page.goto(newerGame)
  await page.locator('.place').nth(1).click()
  const homes=await page.locator('.habitats .choice').allInnerTexts()
  expect(homes.length).toBeGreaterThan(0)
  const pencil=homesUsed*3-1
  const pens=Array.from({length:18},(_,i)=>({kind:homes[i%homes.length].trim(),keeper:i%2===0,
    animals:Array.from({length:i>=homesUsed?0:i===homesUsed-1?2:3},(_,j)=>({name:j?`Pip ${i} ${j}`:'🦊'.repeat(40),art:dot,fed:Date.now(),
      ...(j<2&&{size:j?125:15}),...(i<3&&{voice:`data:audio/${['webm','mp4','ogg'][i]};base64,YWJj`})}))}))
  await store(page,{'game-studio:draw-zoo:v3':JSON.stringify({minutes:605,pens,pencil,meals:12})})
  await page.goto(newerGame)
  await page.locator('#pencil').click()
  const [guide]=await guides(page)
  await page.locator('#close').click()
  await startDrawing(page,guide,'Made-up name')
  await makeCheckpoint(page)
  await page.locator('#clock').click()
  await makeCheckpoint(page)
  const all=await everything(page,newerGame)
  expect(all).toMatchObject({minutes:720,pens,pencil,meals:12,drawing:{name:'Made-up name',template:guide}})
  expect(all.checkpoints.map(one=>one.minutes)).toEqual([720,605,605])
  expect(all.checkpoints[1]).toMatchObject({pens,drawing:{name:'Made-up name',template:guide}})
  expect(all.checkpoints[2]).toMatchObject({pens,pencil,meals:12})
  expect(all.checkpoints[2].drawing).toBeUndefined()
  return all
}

test('an older game opens a full zoo and gives it all back',async({page})=>{
  const before=await makeZoo(page)
  expect(await loss(page,older,before)).toBe('')
  // The saved file must open there too, in a browser with no zoo.
  const {file,saved}=await saveFile(page)
  await store(page)
  await page.goto('/older-game')
  await page.locator('#save').click()
  await page.locator('#file').setInputFiles(file)
  await page.locator('#accept').click()
  const mine={...saved,checkpoints:[]},theirs={...(await saveFile(page)).saved,checkpoints:[]}
  expect(changed(asThere(mine,theirs),theirs)).toBe('')
})

test('an older game keeps a drawing on a guide it has never seen',async({page})=>{
  await page.route('**/older-game',route=>route.fulfill({contentType:'text/html',body:older}))
  await store(page)
  await page.goto('/older-game')
  await page.locator('#pencil').click()
  const known=await guides(page)
  await store(page)
  await page.goto(newerGame)
  await page.locator('#pencil').click()
  const unknown=(await guides(page)).filter(guide=>!known.includes(guide))
  for(const guide of unknown.length?unknown:known.slice(-1))for(const name of [guide,'Made-up name'])await test.step(guide+' called '+name,async()=>{
    await store(page)
    await page.goto(newerGame)
    await startDrawing(page,guide,name)
    const before=await everything(page,newerGame)
    expect(before.drawing).toMatchObject({name})
    expect(await loss(page,older,before)).toBe('')
  })
})

// The checks above must notice games like these. All of them use the same save slot.
if(!newer)test.describe('unsafe older games are caught',()=>{
  test.skip(({viewport})=>viewport?.width!==1280,'These cover the check itself. One browser is enough.')
  const previous:string=readFileSync('tests/previous-game.html','utf8')
  // The page's own security policy would stop an edited script, so take it out first.
  const open=previous.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i,'')
  // The previous game, except that it changes each zoo as it saves it.
  const saving=(change:string)=>open.replace('<head>',`<head><script>{
    const put=Storage.prototype.setItem,media=f=>f==='art'||f==='voice'
    Storage.prototype.setItem=function(key,text){
      if(key==='game-studio:draw-zoo:v8'){
        const file=JSON.parse(text),all=[],zoo=JSON.parse(file.states,(f,v)=>media(f)?file.media[v]:v)
        ${change}
        const states=JSON.stringify(zoo,(f,v)=>media(f)&&typeof v==='string'?(all.includes(v)||all.push(v),all.indexOf(v)):v)
        text=JSON.stringify({media:all,states})
      }
      put.call(this,key,text)
    }
  }</script>`)
  const games:[string,string,string][]=[
    ['the previous game itself, saving through the same script',saving(''),''],
    ['a page that names the slot but cannot read it','<!doctype html><title>Made up</title><!-- draw-zoo:v8 -->','the older game does not work'],
    ['a game that refuses large animals and starts again',open.replace(/<=125\b/,'<=50'),'the older game changes checkpoints, drawing, meals, minutes, pencil, pens'],
    // These two still look right until the page is loaded again.
    ['a game that forgets a sound',saving('delete zoo.latest.pens[0].animals[0].voice'),'coming back changes pens'],
    ['a game that forgets which guide a drawing uses',saving('delete zoo.latest.draft.template'),'coming back changes drawing'],
    ['a game that forgets the time of day',saving('delete zoo.latest.minutes'),'coming back changes minutes'],
    ['a game that forgets the time of day inside a checkpoint',saving('delete zoo.records[0].zoo.minutes'),'the older game changes checkpoints'],
    ['a game that forgets a sound inside a checkpoint',saving('delete zoo.records.at(-1).zoo.pens[0].animals[0].voice'),'the older game changes checkpoints'],
    ['a game that forgets the picture inside a checkpoint',saving('zoo.records.at(-1).zoo.pens[0].animals[0].art=zoo.latest.draft.art'),'the older game changes checkpoints'],
    ['a game that keeps one of two checkpoints that look alike',saving('zoo.records.splice(1,1)'),'the older game changes checkpoints'],
    ['a game that puts the checkpoints in another order',saving('zoo.records.sort((a,b)=>a.time-b.time)'),'the older game changes checkpoints'],
    ['a game that hides a copy of the zoo inside a checkpoint',saving('zoo.records[0].zoo.own={zoo:{...zoo.latest}}'),'the older game changes checkpoints'],
    ['a game that hides something in a drawing',saving('zoo.latest.draft.own=zoo.latest.pens[0].animals[0].voice;zoo.records[1].zoo.draft.own=1'),'the older game changes checkpoints']
  ]
  for(const [name,html,expected] of games)test(name,async({page})=>{
    expect(html).not.toBe(expected?open:previous)
    const before=await makeZoo(page,3)
    expect(await loss(page,html,before)).toBe(expected)
  })
  // This one is real. If the game learns to bring the guide back, expect no change here.
  test('the previous game, which loses the guide of a renamed Winter drawing',async({page})=>{
    await store(page)
    await page.goto(newerGame)
    await startDrawing(page,'Walrus','Made-up name')
    expect(await loss(page,previous,await everything(page,newerGame))).toBe('coming back changes drawing')
  })
})
