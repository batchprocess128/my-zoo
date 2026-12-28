import { test, expect, type Page } from '@playwright/test'
import { guideGroups } from '../src/zoo'

// Two copies of the game often share one browser: an open tab, a downloaded file, a new release.
// previous-game.html is the real packaged game from before the Winter guides, copied unchanged from
// docs/index.html at 5bfac5a. It must open anything this version saves, and give it all back.
// Every animal, name and sound here is made up.
const dot='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P8//8/AwAI/AL+kd0LmAAAAABJRU5ErkJggg=='
const sound='data:audio/mp4;base64,YWJj'

test.beforeEach(async({page})=>{
  await page.route('**/previous-game',route=>route.fulfill({contentType:'text/html',path:'tests/previous-game.html'}))
  await page.addInitScript(()=>localStorage.setItem('game-studio:draw-zoo:holiday','on'))
})
// Tapping the clock makes either copy save.
async function visitPrevious(page:Page){
  await page.goto('/previous-game')
  await expect(page.locator('#holiday')).toHaveCount(0)
  await page.locator('#clock').click()
}
async function visitThis(page:Page){
  await page.goto('/')
  await expect(page.locator('#holiday')).toBeVisible()
  await page.locator('#clock').click()
}
// The whole save with its pictures and sounds back in place. The clock keeps moving, so leave it out.
const stored=(page:Page)=>page.evaluate(()=>{
  const {media,states}=JSON.parse(localStorage.getItem('game-studio:draw-zoo:v8')!)
  const {latest,records}=JSON.parse(states,(field,value)=>field==='art'||field==='voice'?media[value]:value)
  const {draft,pens,pencil,meals}=latest
  // This game keeps a spare of the current zoo in the first checkpoint. It is not the player's.
  const checkpoints=records.filter((r:any)=>r.zoo.own!==true).map(({time,zoo:{own,...zoo}}:any)=>({time,zoo}))
  return {pens,pencil,meals,records:checkpoints,drawing:{name:draft?.name,art:draft?.art}}
})
async function startDrawing(page:Page,guide:string,group='Winter'){
  await page.locator('#pencil').click()
  await page.getByRole('button',{name:group,exact:true}).click()
  await page.getByRole('button',{name:guide,exact:true}).click()
  await page.locator('#pad').click({position:{x:90,y:60}})
  await expect(page.locator('#name')).toHaveValue(guide)
  await page.locator('#close').click()
}
async function stillTracing(page:Page,guide:string){
  await expect(page.locator('#task')).toContainText('Your drawing is waiting')
  await page.locator('#pencil').click()
  await expect(page.locator('#name')).toHaveValue(guide)
  await expect(page.getByRole('button',{name:guide,exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#ready')).toBeEnabled()
  await page.locator('#close').click()
}

test('a visit to the previous game keeps a winter drawing and everything since the last checkpoint',async({page})=>{
  await page.addInitScript(({dot,sound})=>{
    if(localStorage.getItem('game-studio:draw-zoo:v8'))return
    const pens=Array.from({length:18},(_,i)=>({kind:i?null:'Lagoon',keeper:false,
      animals:i?[]:[{name:'Tiny',art:dot,fed:Date.now(),size:60,voice:sound}]}))
    localStorage.setItem('game-studio:draw-zoo:v3',JSON.stringify({pens,pencil:1,meals:0}))
  },{dot,sound})
  await page.goto('/')
  // The only checkpoint is older than the keeper, the meal and the drawing.
  await page.locator('.place').first().click()
  await page.locator('#hire').click()
  await page.locator('.place').first().click()
  await page.locator('#contents [data-n]').first().click()
  await startDrawing(page,'Reindeer')
  const before=await stored(page)
  expect(before).toMatchObject({pencil:1,meals:1,drawing:{name:'Reindeer'}})
  expect(before.pens[0]).toMatchObject({keeper:true,animals:[{name:'Tiny',size:60,voice:sound}]})
  expect(before.records).toHaveLength(1)
  expect(before.records[0].zoo.meals).toBe(0)

  await visitPrevious(page)
  await expect(page.locator('#task')).toContainText('Your drawing is waiting')
  expect(await stored(page)).toEqual(before)

  await visitThis(page)
  expect(await stored(page)).toEqual(before)
  await stillTracing(page,'Reindeer')
})

test('a first winter drawing survives the previous game with no checkpoint to fall back on',async({page})=>{
  await page.goto('/')
  await page.locator('.place').first().click()
  await page.locator('#hire').click()
  await startDrawing(page,'Walrus')
  const before=await stored(page)
  expect(before.records).toEqual([])
  expect(before.pens[0].keeper).toBe(true)
  await visitPrevious(page)
  expect(await stored(page)).toEqual(before)
  await visitThis(page)
  expect(await stored(page)).toEqual(before)
  await stillTracing(page,'Walrus')
})

for(const guide of guideGroups.Winter)test('the previous game accepts a drawing in progress: '+guide,async({page})=>{
  await page.goto('/')
  await startDrawing(page,guide)
  const before=await stored(page)
  expect(before.drawing.name).toBe(guide)
  await visitPrevious(page)
  expect(await stored(page)).toEqual(before)
})

test('a file and a checkpoint with a winter drawing open in the previous game',async({page})=>{
  await page.goto('/')
  await startDrawing(page,'Snowy owl')
  const {drawing}=await stored(page)
  await page.locator('#save').click()
  await page.locator('#checkpoint').click()
  await expect(page.locator('#checkpoint')).toContainText('Checkpoint saved')
  const download=page.waitForEvent('download')
  await page.locator('#export').click()
  const file=await (await download).path()

  await visitPrevious(page)
  await page.locator('#save').click()
  await expect(page.locator('.restore')).toHaveCount(1)
  await expect(page.locator('.row')).toContainText('Drawing')
  // Now an empty zoo opens the file.
  await page.evaluate(()=>localStorage.removeItem('game-studio:draw-zoo:v8'))
  await page.goto('/previous-game')
  await page.locator('#save').click()
  await page.locator('#file').setInputFiles(file)
  await page.locator('#accept').click()
  await expect(page.locator('#task')).toContainText('Your drawing is waiting')
  expect((await stored(page)).drawing).toEqual(drawing)
})
