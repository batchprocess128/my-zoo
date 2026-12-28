// The first designer will choose the game state and its validator.
export function saveSlot<T>(game: string, valid: (value: unknown) => value is T,
  storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage) {
  const key = 'game-studio:' + game + ':v1'
  return {
    read(): T | undefined {
      try {
        const raw = storage().getItem(key)
        if (raw === null) return
        const value: unknown = JSON.parse(raw)
        if (valid(value)) return value
      } catch { return }
    },
    write(value: T): boolean {
      try {
        if (!valid(value)) return false
        storage().setItem(key, JSON.stringify(value))
        return true
      } catch { return false }
    }
  }
}

import {upgrade,valid,validVoice,portable,traced,holds,type Animal,type Zoo} from '../zoo'

// `other` names the copy of the game that a checkpoint came from, if it wasn't this tab's own.
type Checkpoint = {time:number; zoo:Zoo; other?:string}
// A sound that waits for the player, and the animal it belongs to.
type Waiting = {name:string; art:string; voice:string}

// Store each unique drawing or sound once, even when four snapshots share it.
// A single write updates the game and its history together or leaves both intact.
//
// Another tab may write here too. Every save is signed `by` the tab that made it and names the save
// it came `after`, so a tab can tell when the zoo on file is not the one it left there.
// Older copies of the game don't sign, and they replace the current zoo with their own, so this game
// keeps a spare of its latest zoo. Older copies do carry the checkpoints along, but only the time and
// the zoo of each. Once a player restores one there, "Save a file" writes out everything inside that zoo.
// So never put anything in a checkpoint that the player can't see. The spare, and which copy each
// checkpoint came from, stay under a key that no older copy reads, changes or saves to a file.
//
// A sound that an older copy saved this zoo without may be one that somebody removed there. Nobody but the
// player knows. It waits under that key too, out of the zoo, until the player brings it back or deletes it.
export const zooKey='game-studio:draw-zoo:v8'
export const notesKey=zooKey+':notes'
const key=zooKey
// Browsers let a site store 2.5 million characters or more. Two of these leave room to play.
const small=800000,picture=100000
const priorKeys=['game-studio:draw-zoo:v7','game-studio:draw-zoo:v6','game-studio:draw-zoo:v4']
type StorageAccess=()=>Pick<Storage,'getItem'|'setItem'>
type Turn={playing:()=>boolean; found:()=>void; silent?:()=>void}
// `playing` says whether this tab may save. `found` runs when another copy's zoo becomes a checkpoint.
// `silent` runs when a sound leaves the zoo on screen to wait for the player.
export function zooSaves(db:StorageAccess=()=>window.localStorage,{playing,found,silent}:Turn={playing:()=>true,found:()=>{}}){
  const signature=Date.now().toString(36)+Math.random().toString(36).slice(2)
  // What this tab last read or wrote, the signature it had, and the save this tab started from.
  // `listed` holds the checkpoints this tab knows. While the signature on file is still `seen`, they are
  // the ones on file, and there is no need to decode every picture again.
  let last:Zoo|undefined,listed:Checkpoint[]=[],seen:string|undefined,after:string|undefined,saves=0
  // Sounds that wait for the player, the ones the player brought back, and whether there is a spare.
  let held:Waiting[]=[],guarded=true
  const chosen=new Set<string>()
  const theirs=()=>{const by=read(key)?.by;return by===undefined||by!==seen}
  // The oldest checkpoint to give up. Another copy's zoo may be the only one of its kind, so it stays
  // until the zoo on screen has everything in it. `first` protects a checkpoint that was just made.
  function oldest(records:Checkpoint[],first=0){
    for(let i=records.length-1;i>=first;i--)if(!records[i].other)return i
    return -1
  }
  function four(records:Checkpoint[]){
    const next=records.slice()
    while(next.length>4){const i=oldest(next,1);next.splice(i<0?4:i,1)}
    return next
  }
  const copy=(z:Zoo):Zoo=>({...z,pens:z.pens.map(p=>({...p,animals:p.animals.map(a=>({...a}))}))})
  function read(k:string){
    try{return JSON.parse(db().getItem(k)||'null')}catch{return null}
  }
  function store(k:string,value:string){
    try{db().setItem(k,value);return true}catch{return false}
  }
  const pieces=(z?:Zoo)=>z?[...z.pens.flatMap(p=>p.animals.flatMap(a=>[a.art,a.voice])),z.draft?.art]:[]
  const isPiece=(field:string)=>field==='art'||field==='voice'
  // A large zoo's pictures and sounds are stored once: the notes only name the ones that the newest checkpoint
  // has. An older copy short of space may drop that checkpoint, so look for the name in everything on file. The
  // name is the length and the end, because a PNG ends with a checksum of the whole picture.
  const nameOf=(piece:string)=>piece.length+':'+piece.slice(-48)
  function pack(notes:object,newest?:Checkpoint){
    const there=new Set(pieces(newest?.zoo))
    return JSON.stringify(notes,(field,value)=>isPiece(field)&&typeof value==='string'&&there.has(value)?nameOf(value):value)
  }
  function unpackNotes(media:unknown[]){
    const named=new Map<string,string|null>()
    for(const piece of media)if(typeof piece==='string')named.set(nameOf(piece),named.has(nameOf(piece))?null:piece)
    return JSON.parse(JSON.stringify(read(notesKey)),(field,value)=>
      isPiece(field)&&typeof value==='string'&&!value.startsWith('data:')?named.get(value)??null:value)
  }
  // The spare lasts as long as the newest checkpoint does: until an older copy has made four more. If one
  // piece is gone, so is the spare. It must never come back with a sound missing.
  function spare(notes:any,records:Checkpoint[]):Checkpoint|undefined{
    if(Number.isFinite(notes?.time)&&records.filter(r=>r.time>notes.time).length<4&&valid(notes.zoo))
      return {time:notes.time,zoo:traced(notes.zoo)}
  }
  const animals=(z:Zoo)=>z.pens.flatMap(p=>p.animals)
  const hears=(z:Zoo,a:{art:string;voice?:string})=>animals(z).some(x=>x.art===a.art&&x.voice===a.voice)
  // The animals in `z` whose sound this older zoo doesn't have, though it has the animal. Pair up the ones that
  // are just the same first, because two animals may share a picture.
  function silenced(z:Zoo,older:Zoo){
    const left=animals(older)
    const unpaired=(all:Animal[],same:(x:Animal,a:Animal)=>boolean)=>all.filter(a=>{
      const i=left.findIndex(x=>x.art===a.art&&x.voice===a.voice&&same(x,a))
      if(i>=0)left.splice(i,1)
      return i<0
    })
    return unpaired(unpaired(animals(z),(x,a)=>x.name===a.name&&x.size===a.size),()=>true)
      .filter(a=>a.voice&&left.some(x=>x.art===a.art))
  }
  function hushed(z:Zoo,older:Zoo){
    const next=copy(z)
    for(const a of silenced(next,older))delete a.voice
    return next
  }
  // Take these sounds out of the zoo and let them wait.
  function hold(lost:Animal[]){
    for(const a of lost){
      const {name,art,voice}=a
      if(voice&&!held.some(h=>h.art===art&&h.voice===voice))held=[{name,art,voice},...held]
      delete a.voice
    }
  }
  // This tab's zoo without the sounds that have to wait, for a tab that may not save.
  function settled(z:Zoo){
    const {latest,held:waits,by}=unpack(),next=copy(z)
    const lost=[...animals(next).filter(a=>waits.some(h=>h.art===a.art&&h.voice===a.voice)),
      ...(latest&&by===undefined?silenced(next,latest):[])]
    for(const a of lost)if(a.voice&&!chosen.has(a.voice)&&last&&hears(last,a))delete a.voice
    return next
  }
  // Checkpoints are told apart by their time, so no two may share one.
  const later=(records:Checkpoint[])=>Math.max(Date.now(),...records.map(r=>r.time+1))
  function unpack(source=key):{latest?:Zoo;records:Checkpoint[];own?:Checkpoint;held:Waiting[];by?:string;after?:string}{
    const data=read(source)
    if(data&&Array.isArray(data.media)&&typeof data.states==='string'){
      try{
        const states=JSON.parse(data.states,(field,value)=>
          field==='art'||field==='voice'?data.media[value]:value)
        const records:Checkpoint[]=[]
        // This game signs its saves and lists the other copies there. After an older copy saves, only the notes know.
        const notes=source===key?read(notesKey):null,others=(data.by===undefined?notes:data)?.others
        for(const record of (Array.isArray(states.records)?states.records:[]).slice(0,4)){
          if(source!==key){
            const zoo=upgrade(record?.zoo)
            if(zoo&&Number.isFinite(record.time))records.push({time:record.time,zoo})
          }else if(valid(record?.zoo)&&Number.isFinite(record.time)){
            const other=others?.[record.time]
            records.push({time:record.time,zoo:traced(record.zoo),...(typeof other==='string'&&{other})})
          }
        }
        const all=source===key?unpackNotes(data.media):null,own=spare(all,records)
        const held=(Array.isArray(all?.held)?all.held:[]).filter((h:any)=>typeof h?.name==='string'&&typeof h.art==='string'&&validVoice(h.voice))
        // When space was short, part of this game's zoo is only in the notes.
        const latest=data.apart&&data.by!==undefined&&all?.by===data.by&&own?own.zoo:upgrade(states.latest)
        return {latest,records,own,held,by:data.by,after:data.after}
      }catch{ /* Leave old editions available for recovery. */ }
    }
    return {records:[],held:[]}
  }
  // The zoo is `guarded` if an older copy can't cost the player any of it. There are two ways to be sure:
  // - The spare needs nothing else on file. That takes twice the room, so only a small zoo gets one.
  // - The spare names what the newest checkpoint has, and there is room for another picture. An older copy
  //   only drops checkpoints when it runs out.
  // If the zoo fits neither way, try it `apart`: a drawing or sound that no checkpoint has goes only in the
  // notes. Older copies show the zoo without it, and can't lose it.
  // If that doesn't fit, keep as much of a spare as possible and let the player know.
  // The player's checkpoints matter more than the spare. Waiting sounds are never given up.
  // `mine` is this game's own zoo, if an older copy's zoo is on file. Then it has to keep its place.
  function write(latest:Zoo,records:Checkpoint[],first:number,sign:{by?:string;after?:string},mine?:Zoo,waits=held){
    if(!valid(latest))return
    records=records.slice()
    const before=[key,notesKey].map(k=>{try{return db().getItem(k)}catch{return null}})
    // An older copy may save again before it hears of this save, and bring back a checkpoint that this one
    // replaces. So the notes remember a few more labels than there are checkpoints.
    const labels=Object.entries(read(notesKey)?.others??{}).slice(-8)
    // The browser counts everything together, so make room in the notes if the new zoo needs it.
    const both=(file:string,notes:string)=>(store(notesKey,notes)&&store(key,file))||
      (store(notesKey,'')&&store(key,file)&&store(notesKey,notes))
    for(;;){
      const newest=records[0],others=Object.fromEntries(records.filter(r=>r.other).map(r=>[r.time,r.other]))
      const gone=Object.fromEntries(labels.filter(([time])=>!records.some(r=>r.time===Number(time))))
      const notes={time:newest?.time??Date.now(),by:sign.by,others:{...gone,...others},held:waits},zoo=portable(mine??latest)
      const file=(zoo:Zoo,apart?:true)=>{
        const ids=new Map<string,number>()
        const states=JSON.stringify({latest:portable(zoo),
          records:records.map(({time,zoo})=>({time,zoo:portable(zoo)}))},(field,value)=>{
          if(!isPiece(field)||typeof value!=='string')return value
          if(!ids.has(value))ids.set(value,ids.size)
          return ids.get(value)
        })
        return JSON.stringify({media:[...ids.keys()],states,others,apart,...sign})
      }
      const whole=file(latest),named=pack({...notes,zoo},newest)
      const alone=(file:string)=>whole.length<small&&both(file,pack({...notes,zoo}))
      const roomy=(file:string)=>both(file,named+' '.repeat(picture))&&store(notesKey,named)
      if(mine){
        if(alone(whole)||both(whole,named))return records
      }else{
        const safe=new Set(records.flatMap(r=>pieces(r.zoo))),thin=copy(latest)
        if(thin.draft&&!safe.has(thin.draft.art))delete thin.draft
        for(const a of animals(thin))if(!safe.has(a.voice))delete a.voice
        const rest=file(thin,true)
        guarded=alone(whole)||alone(rest)||roomy(whole)||roomy(rest)
        if(guarded||both(whole,named)||both(rest,named)||both(whole,pack(notes,newest)))return records
      }
      const i=oldest(records,first)
      if(i<0)break
      records.splice(i,1)
    }
    // Nothing fits. Leave the old file and its notes as they were.
    store(notesKey,'')
    store(key,before[0]??'')
    store(notesKey,before[1]??'')
  }
  function previous(){
    for(const source of priorKeys){
      const data=unpack(source)
      if(data.latest)return data
    }
    return {latest:undefined,records:[]}
  }
  const copyOf=(by?:string)=>by?.split('-')[0]??'older'
  // Is this checkpoint an earlier state of the zoo that the same copy has now? Its drawing may have
  // changed with every line since, so only the animals and homes count.
  const earlier=(r:Checkpoint,zoo:Zoo,other:string)=>r.other===other&&holds(zoo,{...r.zoo,draft:undefined})
  // Add another copy's zoo to the checkpoints. Each copy takes one place, however often it saves.
  function withOther(records:Checkpoint[],zoo:Zoo,other:string){
    const next=records.filter(r=>!earlier(r,zoo,other)&&!(holds(zoo,r.zoo)&&holds(r.zoo,zoo)))
    return four([{time:later(records),zoo,other},...next])
  }
  // The checkpoints for the next save. If the zoo on file came from another copy and has something
  // that ours doesn't, it becomes a checkpoint. `news` is true once, so the player hears about it once.
  function carried(z:Zoo):{records:Checkpoint[];news:boolean}{
    if(!theirs())return {records:listed,news:false}
    const {latest,records,own,by}=unpack(),other=copyOf(by)
    const older=by===undefined?latest:undefined
    if(older&&last){
      // Somebody may have removed a sound there. A sound that was never on file can't be one of those.
      const before=last,lost=silenced(z,older).filter(a=>hears(before,a)&&!chosen.has(a.voice!))
      hold(lost)
      if(lost.length)silent?.()
    }
    const ours=older&&last?hushed(last,older):last??z
    if(!latest||holds(ours,latest))return {records:latest||own?records:previous().records,news:false}
    // It may be a checkpoint already. If this tab knew that one, it is part of our own history.
    // If not, the other copy just made it, and it could roll off before the player ever sees it.
    const safe=records.some(r=>holds(r.zoo,latest)&&(r.other||listed.some(l=>!l.other&&l.time===r.time&&holds(l.zoo,r.zoo))))
    if(safe)return {records,news:false}
    return {records:withOther(records,latest,other),news:![...records,...listed].some(r=>earlier(r,latest,other))}
  }
  function put(z:Zoo,records:Checkpoint[],first:number,news:boolean){
    const by=signature+'-'+saves++
    held=held.filter(h=>!hears(z,h))
    const written=write(z,records.map(r=>r.other&&holds(z,r.zoo)?{time:r.time,zoo:r.zoo}:r),first,{by,after})
    if(!written)return false
    seen=by;last=copy(z)
    // Later play changes the zoo on screen, so remember these as they are now.
    listed=written.map(r=>({...r,zoo:copy(r.zoo)}))
    if(news)found()
    return true
  }
  function save(z:Zoo){
    if(!playing())return false
    const {records,news}=carried(z)
    return put(z,records,0,news)
  }
  function checkpoint(z:Zoo){
    if(!valid(z)||!playing())return false
    const {records,news}=carried(z),data=JSON.stringify(z)
    return put(z,four([{time:later(records),zoo:z},...records.filter(r=>JSON.stringify(r.zoo)!==data)]),1,news)
  }
  return {
    current(){
      const {latest,records,own,by,...file}=unpack()
      seen=after=by;held=file.held;guarded=!latest||by===undefined||!!own
      // An older copy adds checkpoints of its own. This game knows the ones from before its last save.
      listed=by===undefined&&own?records.filter(r=>r.time<=own.time):records
      // An older copy may have saved last. Go on from its zoo only if nothing of ours is missing there.
      let zoo=latest
      if(own&&(!latest||(by===undefined&&!holds(latest,own.zoo)))){
        zoo=copy(own.zoo)
        // If only sounds are missing there, there is one zoo and not two.
        if(latest){hold(silenced(zoo,latest));if(holds(latest,zoo))zoo=latest}
      }
      last=zoo&&copy(zoo)
      return zoo
    },
    legacy:()=>previous().latest??upgrade(read('game-studio:draw-zoo:v3'))??upgrade(read('game-studio:draw-zoo:v2'))??upgrade(read('game-studio:draw-zoo:v1')),
    history:()=>unpack().records,save,checkpoint,
    // Is there a spare, in case an older copy replaces this zoo?
    guarded:()=>guarded,
    // The animals whose sounds are waiting. The next save keeps what the player chose.
    waiting:()=>held.map(h=>h.name),
    deleteSounds(){held=[]},
    // An animal that has another sound by now keeps that one.
    bringBack(z:Zoo){
      held=held.filter(h=>{
        const like=animals(z).filter(a=>a.art===h.art&&!a.voice),a=like.find(a=>a.name===h.name)??like[0]
        if(a){a.voice=h.voice;chosen.add(h.voice)}
        return !a
      })
    },
    settled,
    // Has anyone else saved since this tab last read or wrote? Older copies leave no signature.
    moved:()=>read(key)?.by!==seen,
    signed:()=>read(key)?.by!==undefined,
    // Does this tab have changes that it hasn't saved?
    unsaved:(z:Zoo)=>!last||!holds(last,z)||!holds(z,last),
    // Did another copy just replace our zoo with one that is missing something?
    displaced(){
      const latest=theirs()?unpack().latest:undefined
      return !!latest&&!!last&&!holds(latest,last)
    },
    // Another copy went on from our zoo, and this tab has nothing to add. It can simply catch up.
    behind(z:Zoo){
      if(!theirs())return false
      const {latest,by}=unpack()
      if(!latest||!last)return false
      const ours=by===undefined?hushed(last,latest):last
      return !holds(ours,latest)&&holds(latest,ours)&&holds(last,z)
    },
    // The last save of the tab before this one can arrive after its turn does, since browsers pass on
    // locks and storage separately. Until this tab changes or saves something, that save comes first.
    late(z:Zoo){
      if(!theirs()||seen!==after||this.unsaved(z))return false
      const {latest,by}=unpack()
      return by!==undefined&&!!latest&&!!last&&!(holds(last,latest)&&holds(latest,last))
    },
    // For a tab without the turn: is its zoo safe on file, or did the tab with the turn go on from it?
    kept(z:Zoo){
      const {latest,records,own,...file}=unpack()
      if(!this.unsaved(z)&&seen!==undefined&&(file.by===seen||file.after===seen))return true
      const mine=settled(z)
      return [latest,own?.zoo,...records.map(r=>r.zoo)].some(s=>s&&holds(s,mine))
    },
    // If not, add it to the checkpoints and change nothing else.
    keep(z:Zoo){
      const {latest,records,own,held,by,after}=unpack()
      // A new signature tells the tab with the turn to look at the checkpoints again.
      return !!latest&&valid(z)&&!!write(latest,withOther(records,settled(z),signature),0,{by:by&&by+'+',after},by===undefined?own?.zoo:undefined,held)
    }
  }
}
