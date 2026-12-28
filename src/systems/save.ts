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

import {upgrade,valid,portable,traced,holds,type Zoo} from '../zoo'

// `other` names the copy of the game that a checkpoint came from, if it wasn't this tab's own.
type Checkpoint = {time:number; zoo:Zoo; other?:string}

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
export const zooKey='game-studio:draw-zoo:v8'
export const notesKey=zooKey+':notes'
const key=zooKey
const priorKeys=['game-studio:draw-zoo:v7','game-studio:draw-zoo:v6','game-studio:draw-zoo:v4']
type StorageAccess=()=>Pick<Storage,'getItem'|'setItem'>
type Turn={playing:()=>boolean; found:()=>void}
// `playing` says whether this tab may save. `found` runs when another copy's zoo becomes a checkpoint.
export function zooSaves(db:StorageAccess=()=>window.localStorage,{playing,found}:Turn={playing:()=>true,found:()=>{}}){
  const signature=Date.now().toString(36)+Math.random().toString(36).slice(2)
  // What this tab last read or wrote, the signature it had, and the save this tab started from.
  // `listed` holds the checkpoints this tab knows. While the signature on file is still `seen`, they are
  // the ones on file, and there is no need to decode every picture again.
  let last:Zoo|undefined,listed:Checkpoint[]=[],seen:string|undefined,after:string|undefined,saves=0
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
  // The spare names a picture or sound by its number in the newest checkpoint, if it is there, so that
  // each is stored once. Older copies don't change a checkpoint, so the numbers stay right.
  const pieces=(z?:Zoo)=>z?[...z.pens.flatMap(p=>p.animals.flatMap(a=>[a.art,a.voice])),z.draft?.art]:[]
  // The spare lasts as long as that checkpoint does: until an older copy has made four more. If one piece
  // is gone, so is the spare. It must never come back with a sound missing.
  function spare(notes:any,records:Checkpoint[]):Checkpoint|undefined{
    if(!notes?.zoo||!Number.isFinite(notes.time)||records.filter(r=>r.time>notes.time).length>=4)return
    const shared=pieces(records.find(r=>r.time===notes.first)?.zoo)
    const zoo:unknown=JSON.parse(JSON.stringify(notes.zoo),(field,value)=>
      (field==='art'||field==='voice')&&typeof value==='number'?shared[value]??null:value)
    if(valid(zoo))return {time:notes.time,zoo:traced(zoo)}
  }
  // Checkpoints are told apart by their time, so no two may share one.
  const later=(records:Checkpoint[])=>Math.max(Date.now(),...records.map(r=>r.time+1))
  function unpack(source=key):{latest?:Zoo;records:Checkpoint[];own?:Checkpoint;by?:string;after?:string}{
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
        return {latest:upgrade(states.latest),records,own:spare(notes,records),by:data.by,after:data.after}
      }catch{ /* Leave old editions available for recovery. */ }
    }
    return {records:[]}
  }
  function write(latest:Zoo,records:Checkpoint[],first:number,sign:{by?:string;after?:string},mine=latest){
    if(!valid(latest))return
    records=records.slice()
    const before=read(notesKey)
    for(;;){
      const ids=new Map<string,number>()
      const others=Object.fromEntries(records.filter(r=>r.other).map(r=>[r.time,r.other]))
      const states=JSON.stringify({latest:portable(latest),
        records:records.map(({time,zoo})=>({time,zoo:portable(zoo)}))},(field,value)=>{
        if((field!=='art'&&field!=='voice')||typeof value!=='string')return value
        if(!ids.has(value))ids.set(value,ids.size)
        return ids.get(value)
      })
      const file=JSON.stringify({media:[...ids.keys()],states,others,...sign})
      // The player's checkpoints matter more than the spare, so the spare is the first to go.
      if(store(key,file)||(store(notesKey,'')&&store(key,file))){
        const shared=pieces(records[0]?.zoo),notes={time:Math.max(Date.now(),...records.map(r=>r.time)),first:records[0]?.time,others}
        if(!store(notesKey,JSON.stringify({...notes,zoo:portable(mine)},(field,value)=>
          (field==='art'||field==='voice')&&typeof value==='string'&&shared.includes(value)?shared.indexOf(value):value)))store(notesKey,JSON.stringify(notes))
        return records
      }
      const i=oldest(records,first)
      // Nothing was saved, so the old file and its notes stay as they were.
      if(i<0){if(before)store(notesKey,JSON.stringify(before));return}
      records.splice(i,1)
    }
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
    if(!latest||holds(last??z,latest))return {records:latest||own?records:previous().records,news:false}
    // It may be a checkpoint already. If this tab knew that one, it is part of our own history.
    // If not, the other copy just made it, and it could roll off before the player ever sees it.
    const safe=records.some(r=>holds(r.zoo,latest)&&(r.other||listed.some(l=>!l.other&&l.time===r.time&&holds(l.zoo,r.zoo))))
    if(safe)return {records,news:false}
    return {records:withOther(records,latest,other),news:![...records,...listed].some(r=>earlier(r,latest,other))}
  }
  function put(z:Zoo,records:Checkpoint[],first:number,news:boolean){
    const by=signature+'-'+saves++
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
    const data=JSON.stringify(z),{records,news}=carried(z)
    return put(z,four([{time:later(records),zoo:z},...records.filter(r=>JSON.stringify(r.zoo)!==data)]),1,news)
  }
  return {
    current(){
      const {latest,records,own,by}=unpack()
      seen=after=by
      // An older copy adds checkpoints of its own. This game knows the ones from before its last save.
      listed=by===undefined&&own?records.filter(r=>r.time<=own.time):records
      // An older copy may have saved last. Go on from its zoo only if nothing of ours is missing there.
      const zoo=own&&(!latest||(by===undefined&&!holds(latest,own.zoo)))?own.zoo:latest
      last=zoo&&copy(zoo)
      return zoo
    },
    legacy:()=>previous().latest??upgrade(read('game-studio:draw-zoo:v3'))??upgrade(read('game-studio:draw-zoo:v2'))??upgrade(read('game-studio:draw-zoo:v1')),
    history:()=>unpack().records,save,checkpoint,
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
      const {latest}=unpack()
      return !!latest&&!!last&&!holds(last,latest)&&holds(latest,last)&&holds(last,z)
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
      return [latest,own?.zoo,...records.map(r=>r.zoo)].some(s=>s&&holds(s,z))
    },
    // If not, add it to the checkpoints and change nothing else.
    keep(z:Zoo){
      const {latest,records,own,by,after}=unpack()
      // A new signature tells the tab with the turn to look at the checkpoints again.
      return !!latest&&valid(z)&&!!write(latest,withOther(records,z,signature),0,{by:by&&by+'+',after},own?.zoo)
    }
  }
}
