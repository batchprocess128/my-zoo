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

import {upgrade,valid,portable,traced,type Zoo} from '../zoo'

type Checkpoint = {time:number; zoo:Zoo}

// Store each unique drawing or sound once, even when four snapshots share it.
// A single write updates the game and its history together or leaves both intact.
const key='game-studio:draw-zoo:v8'
const priorKeys=['game-studio:draw-zoo:v7','game-studio:draw-zoo:v6','game-studio:draw-zoo:v4']
type StorageAccess=()=>Pick<Storage,'getItem'|'setItem'>
export function zooSaves(db:StorageAccess=()=>window.localStorage){
  function read(k:string){
    try{return JSON.parse(db().getItem(k)??'null')}catch{return null}
  }
  function unpack(source=key):{latest?:Zoo;records:Checkpoint[]}{
    const data=read(source)
    if(data&&Array.isArray(data.media)&&typeof data.states==='string'){
      try{
        const states=JSON.parse(data.states,(field,value)=>
          field==='art'||field==='voice'?data.media[value]:value)
        const records:Checkpoint[]=[]
        for(const record of (Array.isArray(states.records)?states.records:[]).slice(0,4)){
          const zoo=source===key?valid(record?.zoo)?traced(record.zoo):undefined:upgrade(record?.zoo)
          if(zoo&&Number.isFinite(record.time))records.push({time:record.time,zoo})
        }
        return {latest:upgrade(states.latest),records}
      }catch{ /* Leave old editions available for recovery. */ }
    }
    return {records:[]}
  }
  function write(latest:Zoo,records:Checkpoint[],minimum:number){
    if(!valid(latest))return false
    while(records.length>=minimum){
      const ids=new Map<string,number>()
      const states=JSON.stringify({latest:portable(latest),
        records:records.map(({time,zoo})=>({time,zoo:portable(zoo)}))},(field,value)=>{
        if((field!=='art'&&field!=='voice')||typeof value!=='string')return value
        if(!ids.has(value))ids.set(value,ids.size)
        return ids.get(value)
      })
      try{
        db().setItem(key,JSON.stringify({media:[...ids.keys()],states}))
        return true
      }catch{
        if(records.length===minimum)return false
        records.pop()
      }
    }
    return false
  }
  function previous(){
    for(const source of priorKeys){
      const data=unpack(source)
      if(data.latest)return data
    }
    return {latest:undefined,records:[]}
  }
  function previousRecords(){
    const current=unpack()
    return current.latest?current.records:previous().records
  }
  function checkpoint(z:Zoo){
    if(!valid(z))return false
    const records=unpack().records
    const data=JSON.stringify(z)
    const next=[{time:Date.now(),zoo:z},...records.filter(r=>JSON.stringify(r.zoo)!==data)]
    return write(z,next.slice(0,4),1)
  }
  return {
    current:()=>unpack().latest,
    legacy:()=>previous().latest??upgrade(read('game-studio:draw-zoo:v3'))??upgrade(read('game-studio:draw-zoo:v2'))??upgrade(read('game-studio:draw-zoo:v1')),
    save:(z:Zoo)=>write(z,previousRecords(),0),
    history:()=>unpack().records,checkpoint
  }
}
