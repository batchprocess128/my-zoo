import { expect, test } from 'vitest'
import { saveSlot } from '../src/systems/save'

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
function memory() {
  const items = new Map<string,string>()
  return () => ({
    getItem: (k:string) => items.get(k) ?? null,
    setItem: (k:string, v:string) => { items.set(k,v) }
  })
}
test('fresh sessions can resume without mixing games', () => {
  const db = memory()
  const slot = (game:string) => saveSlot(game, isNumber, db)
  expect(slot('one').read()).toBeUndefined()
  expect(slot('one').write(3)).toBe(true)
  expect(slot('two').write(7)).toBe(true)
  expect(slot('one').read()).toBe(3)
  expect(slot('two').read()).toBe(7)
})
test('ignores malformed and incompatible saves', () => {
  const db = memory()
  for (const value of ['{', '"wrong shape"', 'null']) {
    db().setItem('game-studio:one:v1', value)
    expect(saveSlot('one', isNumber, db).read()).toBeUndefined()
  }
})
test('blocked storage is reported without crashing', () => {
  const slot = saveSlot('one', isNumber, () => { throw Error('blocked') })
  expect(slot.read()).toBeUndefined()
  expect(slot.write(1)).toBe(false)
})

import { fresh, valid, place, work, appetite, spots, type Animal } from '../src/zoo'
const sketch = ():Animal => ({name:'Saltwater crocodile', art:'data:image/png;base64,YQ==', fed:1000})
test('pencils are spent only when a drawing moves into a built home with space',()=>{
  const z=fresh()
  expect(place(z,1,sketch())).toBe(false)
  expect(z.pencil).toBe(0)
  for(let i=0;i<z.pens.length;i++){
    z.pens[i].kind='Lagoon'
    expect(place(z,i,sketch())).toBe(true)
    expect(place(z,i,sketch())).toBe(true)
    expect(place(z,i,sketch())).toBe(true)
    expect(place(z,i,sketch())).toBe(false)
  }
  expect(z.pens).toHaveLength(18)
  expect(z.pencil).toBe(54)
  expect(z.pencil).toBe(spots.length)
  expect(valid(JSON.parse(JSON.stringify(z)))).toBe(true)
  expect(valid({...z,pencil:0})).toBe(false)
})
test('only the keeper in a hungry animal’s home feeds it',()=>{
  const z=fresh(),a=sketch()
  place(z,0,a)
  expect(work(z,181000)).toEqual([])
  z.pens[0].keeper=true
  expect(work(z,181000)).toEqual([0])
  expect(appetite(a,181000)).toBe(100)
  expect(work(z,182000)).toEqual([])
  expect(z.meals).toBe(1)
})

import { habitats, upgrade } from '../src/zoo'
import { zooSaves } from '../src/systems/save'
test('four-plot saves keep art, keepers, drafts and counts without changing the original',()=>{
  const zoo=fresh()
  place(zoo,0,sketch())
  zoo.pens[0].keeper=true
  const old={...zoo,meals:12,pens:zoo.pens.slice(0,4).map((p,i)=>i===2?{...p,kind:'Dunes'}:p),
    draft:{...sketch(),guide:false}}
  const before=JSON.stringify(old)
  const next=upgrade(old)!
  expect(next.pens).toHaveLength(18)
  expect(new Set(habitats).size).toBe(13)
  expect(next.pens[2].kind).toBe('Desert')
  expect(next.pens[0]).toEqual(old.pens[0])
  expect(next.draft?.art).toBe(old.draft.art)
  expect(next.meals).toBe(12)
  next.pens[0].animals[0].fed++
  expect(JSON.stringify(old)).toBe(before)
  expect(upgrade({...old,pencil:4})).toBeUndefined()
  expect(upgrade({...old,pens:[...old.pens,null]})).toBeUndefined()
  expect(upgrade({...old,draft:{...old.draft,art:'bad'}})).toBeUndefined()
})
test('older four-home games can resume with more than eight drawings',()=>{
  const z=fresh()
  z.pens.length=4
  z.pens.forEach((p,i)=>{p.kind='Meadow';place(z,i,sketch());place(z,i,sketch())})
  const next=upgrade(z)!
  for(let i=4;i<10;i++){
    next.pens[i].kind=habitats[i]
    expect(place(next,i,sketch())).toBe(true)
    expect(place(next,i,sketch())).toBe(true)
  }
  expect(next.pencil).toBe(20)
  expect(upgrade(next)).toEqual(next)
})
test('four recoverable milestones coexist with current and original games',()=>{
  const db=memory(),storage=()=>({...db(),removeItem:()=>{}})
  const slot=zooSaves(storage)
  const z=fresh(),original=JSON.stringify({...z,pens:z.pens.slice(0,4)})
  db().setItem('game-studio:draw-zoo:v1',original)
  expect(slot.legacy()).toEqual(z)
  for(let i=0;i<6;i++){z.meals=i;expect(slot.checkpoint(z)).toBe(true)}
  z.meals++
  expect(slot.save(z)).toBe(true)
  const resumed=zooSaves(storage)
  expect(resumed.current()?.meals).toBe(6)
  expect(resumed.history().map(r=>r.zoo.meals)).toEqual([5,4,3,2])
  expect(db().getItem('game-studio:draw-zoo:v1')).toBe(original)
})
test('blocked autosaves are reported and the last good save survives a quota error',()=>{
  const db=memory()
  let full=false
  const slot=zooSaves(()=>({...db(),removeItem:()=>{},setItem:(k,v)=>{
    if(full)throw Error('storage full')
    db().setItem(k,v)
  }}))
  const z=fresh()
  expect(slot.save(z)).toBe(true)
  full=true;z.meals=1
  expect(slot.save(z)).toBe(false)
  expect(slot.checkpoint(z)).toBe(false)
  expect(slot.current()?.meals).toBe(0)
})

import {templates} from '../src/zoo'
import {tracing} from '../src/art'
test('each guide is distinct, resumes with a draft and accepts old guide-only saves',()=>{
  expect(new Set(templates.map(tracing)).size).toBe(37)
  for(const template of templates){
    const draft={art:sketch().art,name:'New friend',guide:true,template}
    expect(upgrade({...fresh(),draft})?.draft).toEqual(draft)
    expect(upgrade({...fresh(),draft:{...draft,template:'unknown'}})).toBeUndefined()
  }
  const older={name:'First sketch',guide:true,art:sketch().art}
  expect(upgrade({...fresh(),draft:older})?.draft).toMatchObject(older)
})
test('old zoo with eight residents can build all three new habitats',()=>{
  const old=fresh()
  old.pens.length=4
  old.pens.forEach((p,i)=>{p.kind='Lagoon';place(old,i,sketch());place(old,i,sketch())})
  const expanded=upgrade(old)!
  expanded.pens[4].kind='Prairie'
  expanded.pens[5].kind='Taiga'
  expanded.pens[6].kind='Tundra'
  expect(upgrade(expanded)?.pens.slice(0,4)).toEqual(old.pens)
  expect(expanded.pencil).toBe(8)
})

import {sizeOf} from '../src/zoo'
test('old sizes default to 100 and saved sizes and local audio are validated',()=>{
  const z=fresh(),a=sketch()
  place(z,0,a)
  expect(sizeOf(a)).toBe(100)
  a.voice='data:audio/webm;base64,YQ=='
  for(const size of [15,25,100,125]){
    a.size=size
    expect(upgrade(JSON.parse(JSON.stringify(z)))?.pens[0].animals[0]).toEqual(a)
  }
  for(const size of [0,14,126,25.5,NaN]){a.size=size;expect(valid(z)).toBe(false)}
  a.size=100
  for(const voice of ['https://example.invalid/clip','data:text/html;base64,YQ==','data:audio/webm;base64,'+'A'.repeat(200001)]){
    a.voice=voice;expect(valid(z)).toBe(false)
  }
})
test('history shares media while individual sizes, recordings and drafts restore independently',()=>{
  const db=memory(),slot=zooSaves(db),z=fresh(),a=sketch()
  place(z,0,a);place(z,0,sketch())
  z.draft={name:'In progress',art:a.art,guide:false}
  const sound='data:audio/mp4;base64,YWJj'
  a.voice=sound
  for(const size of [15,30,60,125]){a.size=size;expect(slot.checkpoint(z)).toBe(true)}
  const snapshot=db().getItem('game-studio:draw-zoo:v8')!
  expect(snapshot.split(sound)).toHaveLength(2)
  expect(snapshot.split(a.art)).toHaveLength(2)
  delete a.voice;expect(slot.save(z)).toBe(true)
  const next=zooSaves(db)
  expect(next.current()?.pens[0].animals[0].voice).toBeUndefined()
  expect(next.history().map(r=>r.zoo.pens[0].animals[0].size)).toEqual([125,60,30,15])
  const recovered=next.history()[2].zoo
  expect(recovered.pens[0].animals[0].voice).toBe(sound)
  expect(recovered.pens[0].animals[1].voice).toBeUndefined()
  expect(recovered.draft).toEqual(z.draft)
})

test('a full ten-home file and its browser checkpoints expand without losing any media',()=>{
  const z=fresh(),db=memory(),slot=zooSaves(db)
  z.pens.length=10
  z.pens.forEach((p,i)=>{
    p.kind=habitats[i];p.keeper=true
    for(const size of [25,125])place(z,i,{...sketch(),size,voice:'data:audio/mp4;base64,YQ=='})
  })
  const media=[sketch().art,z.pens[0].animals[0].voice]
  const states=JSON.stringify({latest:z,records:[{time:123,zoo:{...z,meals:5}}]},
    (key,value)=>key==='art'||key==='voice'?media.indexOf(value):value)
  const oldKey='game-studio:draw-zoo:v4',packed=JSON.stringify({media,states})
  db().setItem(oldKey,packed)
  const next=slot.legacy()!
  expect(next).toEqual(upgrade(JSON.parse(JSON.stringify(z))))
  expect(next.pens.slice(0,10)).toEqual(z.pens)
  expect(next.pens.slice(10)).toEqual(fresh().pens.slice(10))
  expect(slot.save(next)).toBe(true)
  expect(slot.history()).toEqual([{time:123,zoo:{...next,meals:5}}])
  expect(place(next,9,sketch())).toBe(true)
  expect(place(next,9,sketch())).toBe(false)
  expect(next.pencil).toBe(21)
  expect(work(next,181000)).toHaveLength(10)
  expect(next.meals).toBe(21)
  expect(slot.checkpoint(next)).toBe(true)
  expect(slot.current()).toEqual(next)
  expect(db().getItem(oldKey)).toBe(packed)
})

import {animalBox,onGround,outing,routes,nameLimit} from '../src/zoo'
test('each walk joins the last, stays inside the fence and changes style',()=>{
  let seed=17
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  let walk=outing({x:.5,y:.5},undefined,[],random)
  const seen=new Set<string>()
  for(let n=0;n<160;n++){
    const next=outing(walk.to,walk.kind,[],random)
    expect(next.kind).not.toBe(walk.kind)
    expect(next.points[0]).toEqual(walk.to)
    expect(next.points.at(-1)!.x).toBeCloseTo(next.to.x)
    expect(next.points.at(-1)!.y).toBeCloseTo(next.to.y)
    expect(next.points.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)).toBe(true)
    seen.add(next.kind)
    walk=next
  }
  expect(seen).toEqual(new Set(routes))
})
test('the entire drawing clears the rails for all sizes and all corners of the walking area',()=>{
  for(let size=15;size<=125;size+=5)for(const aspect of [.1,.6,1,1.1,1.4,3,10]){
    const side=animalBox*size/100
    const w=side*Math.min(1,aspect),h=side*Math.min(1,1/aspect)
    for(const u of [0,1])for(const v of [0,1]){
      const {x,y}=onGround(size,aspect,{x:u,y:v})
      const edge=Math.abs(x)+w/2
      expect((edge<=139&&y<=55&&y-h>=-89)||(edge<=114&&y<=60&&y-h>=-100)).toBe(true)
    }
  }
})
test('long names survive a draft, placement, a rename, and checkpoint recovery',()=>{
  const z=fresh(),db=memory(),slot=zooSaves(db)
  const name='Long'.repeat(20)
  expect(name).toHaveLength(nameLimit)
  z.draft={art:sketch().art,guide:false,name}
  expect(upgrade(z)?.draft?.name).toBe(name)
  const resident={...sketch(),name}
  place(z,0,resident)
  expect(slot.checkpoint(z)).toBe(true)
  const packed=db().getItem('game-studio:draw-zoo:v8')!
  db().setItem('game-studio:draw-zoo:v6',packed)
  expect(slot.legacy()?.pens[0].animals[0].name).toBe(name)
  resident.name='New '.repeat(19)+'name'
  expect(slot.save(z)).toBe(true)
  expect(slot.current()?.pens[0].animals[0].name).toBe(resident.name)
  expect(slot.history()[0].zoo.pens[0].animals[0].name).toBe(name)
  resident.name+='!'
  expect(upgrade(z)).toBeUndefined()
})

import {daylight,guideGroups} from '../src/zoo'
test('daylight returns to sunrise and the dial skips to the next scene',()=>{
  const times=[360,720,1080,1320,1800]
  expect(times.map(m=>daylight(m).phase)).toEqual(['Sunrise','Noon','Sunset','Night','Sunrise'])
  expect(times.map(m=>daylight(m).next)).toEqual([720,1080,1320,360,720])
  expect(daylight(0).time).toBe('12:00 AM')
  expect(daylight(720).time).toBe('12:00 PM')
  expect(daylight(1439).time).toBe('11:59 PM')
  for(let m=0;m<1440;m++){
    for(const k of ['night','dawn','dusk','noon'] as const){
      expect(Math.abs(daylight(m)[k]-daylight(m+1)[k])).toBeLessThan(.01)
    }
  }
})
test('earlier zoo and new overnight drafts restore separately',()=>{
  const db=memory(),slot=zooSaves(db)
  const earlier=fresh()
  place(earlier,0,sketch())
  const old={...earlier,pens:earlier.pens.map(p=>({...p,animals:p.animals.map(a=>({...a,art:0}))}))}
  db().setItem('game-studio:draw-zoo:v7',JSON.stringify({states:JSON.stringify({latest:old,records:[]}),media:[sketch().art]}))
  const z=slot.legacy()!
  expect(z).toEqual(earlier)
  expect(z.minutes).toBeUndefined()
  z.minutes=1320
  z.draft={name:'Moonlight',art:sketch().art,template:'Cloud dragon',guide:true}
  expect(slot.checkpoint(z)).toBe(true)
  expect(slot.current()).toEqual(z)
  expect(slot.history()[0].zoo).toEqual(z)
  expect(slot.legacy()).toEqual(earlier)
  for(const minutes of [-1,1440,4.5,'night'])expect(upgrade({...z,minutes})).toBeUndefined()
  expect(guideGroups.Classics).toHaveLength(8)
  expect(guideGroups.Fantasy).toHaveLength(3)
  expect(new Set(templates).size).toBe(37)
})

import { safePictures, pixelLimit } from '../src/zoo'
test('imported pictures need a PNG header and a reasonable size',()=>{
  const bytes=(n:number)=>[24,16,8,0].map(shift=>String.fromCharCode(n>>>shift&255)).join('')
  const header=(w:number,h:number)=>'data:image/png;base64,'+
    btoa('\x89PNG\r\n\x1a\n\0\0\0\rIHDR'+bytes(w)+bytes(h)+'\0'.repeat(9))
  const check=(art:string)=>{
    const z=fresh();place(z,0,{...sketch(),art});return safePictures(z)
  }
  expect(safePictures(fresh())).toBe(true)
  for(const [w,h] of [[1,1],[426,286],[900,450],[2048,2048]])expect(check(header(w,h))).toBe(true)
  for(const [w,h] of [[0,10],[2049,2048],[12000,12000],[4294967295,1]])expect(check(header(w,h))).toBe(false)
  expect(check('data:image/png;base64,YQ==')).toBe(false)
  expect(check('data:image/png;base64,'+btoa('GIF89a'+' '.repeat(40)))).toBe(false)
  const z=fresh();z.draft={name:'',art:header(12000,12000),guide:true}
  expect(safePictures(z)).toBe(false)
  expect(pixelLimit).toBeGreaterThan(900*450)
})

import { isFestive } from '../src/holiday'
test('only December turns Christmas on by itself, and a choice always wins',()=>{
  for(let month=0;month<12;month++){
    const day=new Date(2026,month,15)
    expect(isFestive(null,day)).toBe(month===11)
    expect(isFestive('on',day)).toBe(true)
    expect(isFestive('off',day)).toBe(false)
  }
  // The first and last moments of the month, in the player's own time zone.
  expect(isFestive(null,new Date(2026,10,30,23,59))).toBe(false)
  expect(isFestive(null,new Date(2026,11,1))).toBe(true)
  expect(isFestive(null,new Date(2026,11,31,23,59))).toBe(true)
  expect(isFestive(null,new Date(2027,0,1))).toBe(false)
  expect(isFestive('unknown',new Date(2026,6,1))).toBe(false)
})
test('older saves gain the winter guides without losing anything',()=>{
  const old=fresh()
  old.pens.length=4
  place(old,0,sketch())
  const next=upgrade({...old,draft:{name:'Tusks',art:sketch().art,guide:true,template:'Walrus'}})!
  expect(next.pens[0]).toEqual(old.pens[0])
  expect(next.draft?.template).toBe('Walrus')
  expect(guideGroups.Winter).toHaveLength(6)
})

import { newerGuides, portable } from '../src/zoo'
// The guides that every published copy using the v8 save already knew. This list never grows.
// If this test fails because you added a guide, add its name to `newerGuides` in src/zoo.ts.
const firstGuides=['Crocodile','Fox','Stegosaurus','Frog','Owl','Toucan','Dragonfly','Butterfly','Giraffe',
  'Elephant','Cat','Rabbit','Panda','Snake','Tortoise','Chameleon','Gecko','Penguin','Flamingo','Hummingbird',
  'Bee','Ladybug','Seahorse','Octopus','Jellyfish','Manta ray','Axolotl','Crab','Sprout','Star puff','Cloud dragon']
test('older copies of the game never meet a guide they would refuse',()=>{
  expect(firstGuides).toHaveLength(31)
  expect(templates.filter(t=>!firstGuides.includes(t))).toEqual([...newerGuides])
  for(const template of templates)for(const guide of [true,false]){
    const db=memory(),slot=zooSaves(db),z=fresh()
    z.draft={art:sketch().art,name:'Half done',guide,template}
    expect(slot.checkpoint(z)).toBe(true)
    // The same drawing again is not a second checkpoint.
    expect(slot.checkpoint(z)).toBe(true)
    const states=JSON.parse(JSON.parse(db().getItem('game-studio:draw-zoo:v8')!).states)
    for(const {draft} of [states.latest,...states.records.map((r:{zoo:unknown})=>r.zoo),portable(z)])
      expect([undefined,...firstGuides]).toContain(draft.template)
    const next=zooSaves(db)
    expect(next.current()?.draft).toEqual(z.draft)
    expect(next.history().map(r=>r.zoo.draft)).toEqual([z.draft])
    expect(upgrade(JSON.parse(JSON.stringify(portable(z))))?.draft).toEqual(z.draft)
  }
})
test('a winter drawing finds its guide again after an older copy saved it',()=>{
  const art=sketch().art,open=(draft:object)=>upgrade({...fresh(),draft:{art,guide:false,...draft}})?.draft
  expect(open({name:'Walrus'})).toEqual({name:'Walrus',art,guide:true,template:'Walrus'})
  expect(open({name:'Mr Tusks'})).toEqual({name:'Mr Tusks',art,guide:false})
  // The player moved to another guide in the older copy.
  expect(open({name:'Walrus',template:'Crocodile'})).toMatchObject({guide:false,template:'Crocodile'})
  // A guide from a later game, or a damaged note, costs the guide and never the zoo.
  for(const newer of [{template:'Yeti',guide:true},{},null,'Walrus',7])
    expect(open({name:'Mine',newer})).toEqual({name:'Mine',art,guide:false})
})
test('a full browser keeps the last good save when a winter drawing no longer fits',()=>{
  const db=memory()
  let room=Infinity
  const slot=zooSaves(()=>({...db(),setItem:(k,v)=>{
    if(v.length>room)throw Error('storage full')
    db().setItem(k,v)
  }}))
  const z=fresh()
  z.draft={art:sketch().art,name:'Reindeer',guide:true,template:'Reindeer'}
  expect(slot.checkpoint(z)).toBe(true)
  const good=db().getItem('game-studio:draw-zoo:v8')!
  room=good.length-1
  z.meals=1
  // Autosave gives up checkpoints to make room, so the zoo itself still fits.
  expect(slot.save(z)).toBe(true)
  expect(slot.current()).toMatchObject({meals:1,draft:{template:'Reindeer'}})
  const last=db().getItem('game-studio:draw-zoo:v8')!
  room=10;z.meals=2
  expect(slot.save(z)).toBe(false)
  expect(slot.checkpoint(z)).toBe(false)
  expect(db().getItem('game-studio:draw-zoo:v8')).toBe(last)
})

import { holds, type Zoo } from '../src/zoo'
const picture=(n:number)=>'data:image/png;base64,'+btoa('picture '+n)
const names=(z:Zoo)=>z.pens.flatMap(p=>p.animals.map(a=>a.name))
const everything=(db:()=>Pick<Storage,'getItem'>)=>{
  const {latest,records}=JSON.parse(JSON.parse(db().getItem('game-studio:draw-zoo:v8')!).states)
  return new Set([latest,...records.map((r:{zoo:Zoo})=>r.zoo)].flatMap(z=>[...names(z),...z.draft?[z.draft.name]:[]]))
}
function world(){
  const z=fresh()
  z.pens.forEach(p=>p.kind='Meadow')
  return z
}
test('a zoo holds another only when nothing a player made is missing',()=>{
  const a=world();place(a,0,{...sketch(),name:'Ann'});a.pens[0].keeper=true
  const b=upgrade(a)!
  expect(holds(a,b)&&holds(b,a)).toBe(true)
  a.meals=9;a.minutes=5;a.pens[0].animals[0].fed=7
  expect(holds(b,a)).toBe(true)
  const lose:((z:Zoo)=>void)[]=[z=>{z.pens[0].animals[0].name='Bo'},z=>{z.pens[0].animals[0].size=50},
    z=>{z.pens[0].animals[0].voice='data:audio/mp4;base64,YQ=='},z=>{z.pens[0].animals[0].art=picture(1)},
    z=>{z.pens[0].keeper=false},z=>{z.pens[1].kind='Arctic'},z=>{z.pens[0].animals=[]}]
  for(const change of lose){const c=upgrade(a)!;change(c);expect(holds(c,a)).toBe(false)}
  a.draft={name:'Half',art:picture(2),guide:false}
  expect(holds(b,a)).toBe(false)
  expect(holds(a,b)).toBe(true)
})
// Turns stop two tabs from saving at once. This is what happens if that ever fails.
test('tabs that ignore turns and save in any order still keep every animal and drawing',()=>{
  for(let seed=1;seed<=60;seed++){
    let n=seed
    const random=()=>(n=n*16807%2147483647)/2147483647
    const db=memory(),made=new Set(['Ann']),first=world()
    place(first,0,{...sketch(),name:'Ann'})
    zooSaves(db).save(first)
    const tabs=Array.from({length:2},(_,i)=>{const slot=zooSaves(db);return {i,slot,zoo:slot.current()!,count:0}})
    for(let step=0;step<40;step++){
      const tab=tabs[Math.floor(random()*2)],what=random()
      if(what<.35&&tab.count<8){
        const name='T'+tab.i+'-'+tab.count++
        place(tab.zoo,2+tab.i*4+Math.floor(tab.count/3),{...sketch(),name,art:picture(step)})
        made.add(name)
        expect(tab.slot.save(tab.zoo)&&tab.slot.checkpoint(tab.zoo)).toBe(true)
      }else{
        if(what<.6)tab.zoo.draft={name:'Drawing '+tab.i,art:picture(1000+step),guide:false}
        tab.zoo.meals++
        expect(tab.slot.save(tab.zoo)).toBe(true)
        if(tab.zoo.draft)expect(everything(db)).toContain('Drawing '+tab.i)
      }
      for(const name of made)expect(everything(db),`seed ${seed}, step ${step}`).toContain(name)
    }
  }
})
test('a save lost to a write at the same moment is noticed and put back by either tab',()=>{
  const db=memory(),z=world()
  place(z,0,{...sketch(),name:'Ann'})
  zooSaves(db).save(z)
  const before=db().getItem('game-studio:draw-zoo:v8')!
  let late=false
  const a=zooSaves(db),b=zooSaves(()=>({...db(),getItem:(k:string)=>late&&k.endsWith('v8')?before:db().getItem(k)}))
  const mine=a.current()!,yours=b.current()!
  place(mine,1,{...sketch(),name:'Bea'});place(yours,2,{...sketch(),name:'Cat'})
  a.save(mine);late=true;b.save(yours);late=false
  expect(everything(db)).toEqual(new Set(['Ann','Cat']))
  expect([a.displaced(),a.kept(mine),b.kept(yours)]).toEqual([true,false,true])
  // The other tab can add its zoo without the turn, and the one with the turn keeps it.
  expect(a.keep(mine)).toBe(true)
  expect(a.kept(mine)).toBe(true)
  expect(names(b.current()!)).toEqual(['Ann','Cat'])
  yours.meals++;b.save(yours)
  expect(everything(db)).toEqual(new Set(['Ann','Bea','Cat']))
})
test('another zoo outlasts automatic checkpoints until the player has all of it',()=>{
  const db=memory(),z=world()
  zooSaves(db).save(z)
  let news=0
  const a=zooSaves(db,{playing:()=>true,found:()=>news++}),b=zooSaves(db)
  const mine=a.current()!,yours=b.current()!
  place(yours,1,{...sketch(),name:'Cat'});b.save(yours)
  for(let i=0;i<7;i++){place(mine,4+i,{...sketch(),name:'M'+i,art:picture(i)});a.checkpoint(mine)}
  expect(news).toBe(1)
  expect(a.history()).toHaveLength(4)
  const other=a.history().find(r=>r.other)!
  expect(names(other.zoo)).toEqual(['Cat'])
  a.checkpoint(mine)
  const next=other.zoo
  a.save(next)
  expect(a.history().some(r=>r.other)).toBe(false)
  for(let i=0;i<5;i++){next.meals++;a.checkpoint(next)}
  expect(a.history().map(r=>names(r.zoo))).toEqual([['Cat'],['Cat'],['Cat'],['Cat']])
})
test('with no room for both zoos, the save fails out loud and the file stays as it was',()=>{
  const db=memory(),z=world()
  let room=Infinity
  const small=()=>({...db(),setItem:(k:string,v:string)=>{if(v.length>room)throw Error('full');db().setItem(k,v)}})
  zooSaves(db).save(z)
  const a=zooSaves(small),b=zooSaves(db),mine=a.current()!,yours=b.current()!
  place(yours,1,{...sketch(),name:'Cat',art:picture(1).padEnd(900,'A')});b.save(yours)
  place(mine,2,{...sketch(),name:'Bea',art:picture(2).padEnd(900,'A')})
  const file=db().getItem('game-studio:draw-zoo:v8')!
  room=file.length+100
  expect(a.save(mine)).toBe(false)
  expect(a.checkpoint(mine)).toBe(false)
  expect(a.keep(mine)).toBe(false)
  expect(db().getItem('game-studio:draw-zoo:v8')).toBe(file)
  room=Infinity
  expect(a.save(mine)).toBe(true)
  expect(everything(db)).toEqual(new Set(['Cat','Bea']))
})
const mainKey='game-studio:draw-zoo:v8',notesKey=mainKey+':notes'
// Saves the way every published copy does: it replaces the zoo and keeps only the time and zoo of each checkpoint.
function olderCopy(db:ReturnType<typeof memory>,change:(z:Zoo,records:{time:number;zoo:Zoo}[])=>void){
  const file=JSON.parse(db().getItem(mainKey)!),media:string[]=[]
  const sound=(field:string)=>field==='art'||field==='voice'
  const {latest,records}=JSON.parse(file.states,(field,value)=>sound(field)?file.media[value]:value)
  const zoo=upgrade(latest)!,kept=records.slice(0,4).map((r:{time:number;zoo:Zoo})=>({time:r.time,zoo:r.zoo}))
  change(zoo,kept)
  const states=JSON.stringify({latest:zoo,records:kept.slice(0,4)},(field,value)=>
    !sound(field)||typeof value!=='string'?value:media.includes(value)?media.indexOf(value):media.push(value)-1)
  db().setItem(mainKey,JSON.stringify({media,states}))
}
test('a large zoo’s pictures and sounds are stored once, and the spare zoo is the first to go when space is short',()=>{
  const db=memory(),z=world(),art=picture(5).padEnd(800000,'A'),voice='data:audio/mp4;base64,'+'YWJj'.repeat(900)
  const size=(...keys:string[])=>keys.reduce((n,k)=>n+(db().getItem(k)?.length??0),0)
  // A browser's limit covers everything the game stores, not each part.
  let room=Infinity
  const slot=zooSaves(()=>({...db(),setItem:(k,v)=>{if(v.length>size(k)&&v.length+size(k===mainKey?notesKey:mainKey)>room)throw Error('full');db().setItem(k,v)}}))
  place(z,0,{...sketch(),art,voice});slot.checkpoint(z);z.meals++;slot.save(z)
  const file=db().getItem(mainKey)!+db().getItem(notesKey)
  expect(file.split(art)).toHaveLength(2)
  expect(file.split(voice)).toHaveLength(2)
  expect(size(notesKey)).toBeLessThan(2000)
  room=size(mainKey,notesKey);z.pens[0].animals[0].name='A'.repeat(70)
  expect(slot.save(z)).toBe(true)
  expect(slot.history()).toHaveLength(1)
  expect(JSON.parse(db().getItem(notesKey)!).zoo).toBeUndefined()
  // With room again, the spare is back.
  room=Infinity;z.meals++;slot.save(z)
  expect(JSON.parse(db().getItem(notesKey)!).zoo).toBeDefined()
  // A save that fails changes neither part.
  const before=[mainKey,notesKey].map(k=>db().getItem(k))
  room=size(mainKey,notesKey);place(z,1,{...sketch(),art:picture(6).padEnd(50000,'A')})
  expect(slot.checkpoint(z)).toBe(false)
  expect([mainKey,notesKey].map(k=>db().getItem(k))).toEqual(before)
})
test('a checkpoint holds nothing the player cannot see',()=>{
  const db=memory(),z=world(),sound='data:audio/mp4;base64,U0VDUkVU'
  place(z,0,{...sketch(),name:'Ann'})
  const a=zooSaves(db),b=zooSaves(db)
  a.checkpoint(z)
  // The other tab's zoo becomes a checkpoint, and then Ann gets a sound that no checkpoint has.
  const yours=b.current()!
  place(yours,1,{...sketch(),name:'Cat'});b.save(yours)
  z.pens[0].animals[0].voice=sound;a.save(z)
  expect(a.history().some(r=>r.other)).toBe(true)
  const file=JSON.parse(db().getItem(mainKey)!),{records}=JSON.parse(file.states)
  for(const record of records){
    expect(Object.keys(record)).toEqual(['time','zoo'])
    expect(['draft','meals','minutes','pencil','pens']).toEqual(expect.arrayContaining(Object.keys(record.zoo)))
  }
  expect(JSON.stringify(records,(field,value)=>field==='voice'?file.media[value]:value)).not.toContain(sound)
})
test('the spare zoo and the label of another tab come back after an older copy saves',()=>{
  const db=memory(),z=world()
  place(z,0,{...sketch(),name:'Ann',art:picture(1)})
  zooSaves(db).checkpoint(z)
  const a=zooSaves(db),b=zooSaves(db),mine=a.current()!,yours=b.current()!
  place(yours,2,{...sketch(),name:'Cat',art:picture(2)});b.save(yours)
  // Bea is in a checkpoint, and her sound and the drawing are only in the zoo on screen.
  place(mine,1,{...sketch(),name:'Bea',art:picture(3)});a.checkpoint(mine)
  mine.pens[1].animals[0].voice='data:audio/mp4;base64,QmVh';mine.draft={name:'Half',art:picture(4),guide:false}
  a.save(mine)
  const history=a.history()
  expect(new Set(history.map(r=>r.time)).size).toBe(history.length)
  // The older copy never saw Bea.
  olderCopy(db,zoo=>{zoo.pens[1].animals=[];zoo.pencil=1;delete zoo.draft;zoo.meals=9})
  const next=zooSaves(db)
  expect(next.current()).toEqual(upgrade(mine))
  expect(next.history()).toEqual(history)
  expect(next.history().filter(r=>r.other).map(r=>names(r.zoo))).toEqual([['Ann','Cat']])
})
test('an older copy that saves twice before it hears from this tab still takes one checkpoint',()=>{
  const db=memory(),z=world(),slot=zooSaves(db)
  for(const [i,name] of ['Ann','Bea','Dee'].entries()){place(z,i,{...sketch(),name,art:picture(i+1)});slot.checkpoint(z)}
  const mine=slot.history(),line=(n:number)=>olderCopy(db,zoo=>{
    zoo.pens[1].animals=[];zoo.pens[2].animals=[];zoo.pencil=1;zoo.draft={name:'Cat',art:picture(10+n),guide:false}
  })
  line(1);slot.save(z)
  for(let n=2;n<12;n++){
    // Both of its saves start from the same file. The second one lands after this tab's answer to the first.
    const start=db().getItem(mainKey)!
    line(n);slot.save(z)
    db().setItem(mainKey,start);line(n+100);slot.save(z)
    const history=slot.history()
    expect(history.map(r=>r.other)).toEqual(['older',undefined,undefined,undefined])
    expect(history[0].zoo.draft!.art).toBe(picture(110+n))
    expect(history.slice(1)).toEqual(mine)
  }
  // The labels of checkpoints that are gone don't pile up.
  expect(db().getItem(notesKey)!.match(/"older"/g)!.length).toBeLessThan(12)
})
test('the spare zoo lasts as long as the newest checkpoint, and then rolls off',()=>{
  // Ann has a picture and a sound in every checkpoint. Her new name is only in the zoo on screen.
  const start=(checkpoints:number,length=0)=>{
    const db=memory(),z=world(),slot=zooSaves(db)
    place(z,0,{...sketch(),name:'Ann',art:picture(1).padEnd(length,'A'),voice:'data:audio/mp4;base64,QW5u'})
    for(let i=0;i<checkpoints;i++){z.meals++;slot.checkpoint(z)}
    z.pens[0].animals[0].name='Ann Marie';slot.save(z)
    expect(slot.history()).toHaveLength(checkpoints)
    return {db,mine:upgrade(z)}
  }
  const add=(n:number)=>(zoo:Zoo,records:{time:number;zoo:Zoo}[])=>{
    zoo.pens[0].animals[0].name='Bo'
    for(let i=0;i<n;i++)records.unshift({time:Date.now()+1000+i,zoo:upgrade({...zoo,meals:100+i})!})
  }
  for(const checkpoints of [0,1,4])for(let more=0;more<=5;more++){
    const {db,mine}=start(checkpoints)
    olderCopy(db,add(more))
    const now=zooSaves(db).current()!
    if(more<4)expect(now,`${more} more after ${checkpoints}`).toEqual(mine)
    else expect(names(now),`${more} more after ${checkpoints}`).toEqual(['Bo'])
  }
  // An older copy short of space gives up checkpoints. A small zoo's spare doesn't need them, and a large zoo's
  // finds its pictures and sounds wherever they are. If one is gone, it never comes back without it.
  const large=900000
  for(const length of [0,large]){
    const {db,mine}=start(1,length)
    olderCopy(db,(zoo,records)=>{zoo.pens[0].animals[0].name='Bo';records.length=0})
    expect(zooSaves(db).current()).toEqual(mine)
  }
  for(const length of [0,large]){
    const {db,mine}=start(1,length)
    olderCopy(db,(zoo,records)=>{zoo.pens[0].animals[0]={...sketch(),name:'Bo'};records.length=0})
    expect(names(zooSaves(db).current()!)).toEqual(length?['Bo']:names(mine!))
  }
  // Damaged notes cost the spare and never the zoo.
  for(const notes of ['','{','7','{"zoo":{}}','{"time":1,"zoo":{"pens":null}}','{"time":1e20,"others":7,"zoo":7}']){
    const {db}=start(1)
    olderCopy(db,zoo=>{zoo.pens[0].animals[0].name='Bo'})
    db().setItem(notesKey,notes)
    expect(names(zooSaves(db).current()!)).toEqual(['Bo'])
    expect(zooSaves(db).history()).toHaveLength(1)
  }
})

// An older copy that saves this zoo without a sound may be telling us that somebody removed it.
const secret='data:audio/webm;base64,U0VDUkVU',onFile=(db:ReturnType<typeof memory>)=>(db().getItem(mainKey)??'')+(db().getItem(notesKey)??'')
const visible=(slot:ReturnType<typeof zooSaves>,z:Zoo)=>JSON.stringify([z,slot.history(),slot.settled(z)])
function heard(silentCheckpoint:boolean){
  const db=memory(),z=world(),slot=zooSaves(db)
  place(z,0,{...sketch(),name:'Ann',art:picture(1)})
  if(silentCheckpoint)slot.checkpoint(z)
  z.pens[0].animals[0].voice=secret;slot.save(z)
  return {db,z,slot}
}
for(const checkpoint of [true,false])test(`a sound removed in an older copy waits for the player, ${checkpoint?'with':'without'} a checkpoint that matches`,()=>{
  const removed=()=>{
    const {db}=heard(checkpoint)
    olderCopy(db,zoo=>{delete zoo.pens[0].animals[0].voice})
    return db
  }
  const open=(db:ReturnType<typeof memory>,waits=true)=>{
    let news=0
    const slot=zooSaves(db,{playing:()=>true,found:()=>news++}),z=slot.current()!
    // Even before the first save, which waits for the turn.
    if(waits)expect(visible(slot,z)).not.toContain(secret)
    expect(slot.waiting()).toEqual(waits?['Ann']:[])
    expect(slot.save(z)).toBe(true)
    expect(news).toBe(0)
    return {slot,z}
  }
  let db=removed(),{slot,z}=open(db)
  // It stays out of the zoo, the checkpoints, files and the part an older copy reads, however often the game opens.
  for(let i=0;i<3;i++){
    expect(slot.waiting()).toEqual(['Ann'])
    expect(visible(slot,z)).not.toContain(secret)
    expect(db().getItem(mainKey)).not.toContain(secret)
    expect(db().getItem(notesKey)).toContain(secret);
    ({slot,z}=open(db))
  }
  slot.bringBack(z);slot.save(z)
  expect(slot.waiting()).toEqual([])
  expect(open(db,false).z.pens[0].animals[0].voice).toBe(secret)
  // So does a zoo that has the sound, such as an earlier checkpoint.
  db=removed();({slot,z}=open(db))
  z.pens[0].animals[0].voice=secret;slot.save(z)
  expect(slot.waiting()).toEqual([])
  // The other choice leaves nothing behind.
  db=removed();({slot,z}=open(db))
  slot.deleteSounds();slot.save(z)
  expect(onFile(db)).not.toContain(secret)
  expect(open(db,false).z.pens[0].animals[0].voice).toBeUndefined()
})
for(const checkpoint of [true,false])test(`a sound removed in an older copy leaves a tab that is still open, ${checkpoint?'with':'without'} a checkpoint that matches`,()=>{
  const {db}=heard(checkpoint)
  let asked=0,news=0
  const slot=zooSaves(db,{playing:()=>true,found:()=>news++,silent:()=>asked++}),z=slot.current()!
  const remove=()=>olderCopy(db,zoo=>{delete zoo.pens[0].animals[0].voice})
  remove()
  expect(slot.displaced()).toBe(true)
  slot.save(z)
  expect([asked,news,slot.waiting()]).toEqual([1,0,['Ann']])
  expect(visible(slot,z)).not.toContain(secret)
  // Once the player has chosen, the same older copy may go on saving.
  slot.bringBack(z);slot.save(z);remove();slot.save(z);remove();slot.checkpoint(z)
  expect([asked,news,z.pens[0].animals[0].voice]).toEqual([1,0,secret])
  // Removing it here is final, whatever the older copy saves.
  remove();delete z.pens[0].animals[0].voice;slot.save(z)
  expect(slot.waiting()).toEqual([])
  // A sound that was never on file can't have been removed there.
  const recorded='data:audio/webm;base64,TkVX'
  remove();z.pens[0].animals[0].voice=recorded;slot.save(z)
  expect([asked,slot.waiting(),z.pens[0].animals[0].voice]).toEqual([1,[],recorded])
})
test('a sound replaced in an older copy waits, and nothing takes its place by itself',()=>{
  const {db}=heard(true),other='data:audio/webm;base64,T1RIRVI='
  olderCopy(db,zoo=>{zoo.pens[0].animals[0].voice=other})
  let news=0
  const slot=zooSaves(db,{playing:()=>true,found:()=>news++}),z=slot.current()!
  slot.save(z)
  expect(z.pens[0].animals[0].voice).toBeUndefined()
  expect([slot.waiting(),news]).toEqual([['Ann'],1])
  expect(visible(slot,z)).not.toContain(secret)
  expect(slot.history().find(r=>r.other)!.zoo.pens[0].animals[0].voice).toBe(other)
  // An animal that has another sound keeps it, and the first one goes on waiting.
  z.pens[0].animals[0].voice=other;slot.bringBack(z);slot.save(z)
  expect([z.pens[0].animals[0].voice,slot.waiting()]).toEqual([other,['Ann']])
})
test('a sound waits for the animal that lost it, even when others look and sound the same',()=>{
  const triplets=[{name:'Ann',size:15},{name:'Ann',size:125},{name:'Bea'}]
  const sounds=(z:Zoo)=>z.pens[0].animals.map(a=>a.voice!==undefined)
  for(const open of [true,false])for(const quiet of [0,1,2]){
    const db=memory(),z=world(),slot=zooSaves(db)
    for(const one of triplets)place(z,0,{...sketch(),...one,art:picture(1),voice:secret})
    slot.save(z)
    olderCopy(db,zoo=>{delete zoo.pens[0].animals[quiet].voice})
    let news=0
    const next=open?slot:zooSaves(db,{playing:()=>true,found:()=>news++}),mine=open?z:next.current()!
    next.save(mine)
    expect(sounds(mine)).toEqual([0,1,2].map(i=>i!==quiet))
    expect([news,next.history().filter(r=>r.other)]).toEqual([0,[]])
  }
})
test('a resting tab gives nobody a sound that was removed in an older copy',()=>{
  for(const held of [true,false]){
    const {db,z,slot}=heard(true)
    place(z,1,{...sketch(),name:'Bea',art:picture(2)})
    olderCopy(db,zoo=>{delete zoo.pens[0].animals[0].voice;zoo.meals=3})
    if(held){const next=zooSaves(db);next.save(next.current()!)}
    expect(JSON.stringify(slot.settled(z))).not.toContain(secret)
    expect(slot.keep(z)).toBe(true)
    expect(JSON.stringify(slot.history())).not.toContain(secret)
    expect(slot.history().some(r=>names(r.zoo).includes('Bea'))).toBe(true)
    expect(slot.kept(z)).toBe(true)
    expect(zooSaves(db).current()&&onFile(db)).toContain(secret)
  }
})
// Browsers count everything a site stores. `room` is how many characters fit.
function short(room:number){
  const db=memory(),all=new Set<string>()
  return {db:()=>({...db(),setItem:(k:string,v:string)=>{
    let used=k.length+v.length
    for(const other of all)if(other!==k)used+=other.length+db().getItem(other)!.length
    if(used>room)throw Error('full')
    all.add(k);db().setItem(k,v)
  }}),room:(n:number)=>{room=n}}
}
for(const room of [150000,300000])test(`a large drawing survives an older copy when ${room} characters fit`,()=>{
  const {db}=short(room),z=world(),slot=zooSaves(db)
  place(z,0,{...sketch(),name:'Ann',art:picture(1)});slot.checkpoint(z)
  z.draft={name:'Half',art:picture(2).padEnd(90000,'A'),guide:false}
  expect(slot.save(z)).toBe(true)
  expect(slot.guarded()).toBe(true)
  expect(zooSaves(db).current()).toEqual(upgrade(z))
  olderCopy(db,zoo=>{delete zoo.draft;zoo.meals=4})
  const next=zooSaves(db)
  expect(next.current()).toEqual(upgrade(z))
  expect(JSON.stringify(next.history())).not.toContain('AAAA')
})
test('a zoo with no room for a sure spare is saved, and the game can tell',()=>{
  const {db,room}=short(95000),z=world(),slot=zooSaves(db)
  place(z,0,{...sketch(),name:'Ann',art:picture(1).padEnd(60000,'A')});slot.checkpoint(z)
  expect(slot.guarded()).toBe(false)
  z.meals++
  expect(slot.save(z)).toBe(true)
  expect(zooSaves(db).current()).toEqual(upgrade(z))
  room(400000)
  expect(slot.save(z)).toBe(true)
  expect(slot.guarded()).toBe(true)
  // A game that opens on a zoo without any spare knows it too.
  db().setItem(notesKey,'')
  const next=zooSaves(db);next.current()
  expect(next.guarded()).toBe(false)
})
test('a resting tab never takes the room of the spare zoo',()=>{
  const {db,room}=short(1e9),z=world(),slot=zooSaves(db)
  place(z,0,{...sketch(),name:'Ann',art:picture(1)});slot.checkpoint(z)
  const resting=zooSaves(db),theirs=resting.current()!
  z.draft={name:'Half',art:picture(2).padEnd(90000,'A'),guide:false};slot.save(z)
  olderCopy(db,zoo=>{delete zoo.draft;zoo.meals=4})
  place(theirs,1,{...sketch(),name:'Bea',art:picture(3).padEnd(50000,'A')})
  room(110000)
  expect(resting.keep(theirs)).toBe(false)
  expect(zooSaves(db).current()).toEqual(upgrade(z))
  room(300000)
  expect(resting.keep(theirs)).toBe(true)
  expect(zooSaves(db).current()).toEqual(upgrade(z))
})
