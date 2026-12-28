// Each open tab holds a whole zoo, and each save replaces the one before it. So one tab plays at a
// time: the newest tab asks for the turn, and the tab that had it finishes saving and rests.
//
// The request is a small note in storage. Every tab reads it before it saves, and storage events
// deliver it at once. That alone leaves a moment between reading the note and saving, so where the
// browser has Web Locks the turn is also a lock. The next tab starts only after the last one lets go.
const key='game-studio:draw-zoo:turn'
const settle=300, patience=1500
type StorageAccess=()=>Pick<Storage,'getItem'|'setItem'>
type State='waiting'|'playing'|'leaving'|'resting'

// `start` runs when this tab may save. `leave` runs while it still may, for any last changes.
// `rest` runs once another tab has the turn. None of them runs before this function returns.
export function takeTurn(on:{start:()=>void;leave:()=>void;rest:()=>void},db:StorageAccess=()=>window.localStorage){
  const id=String(Date.now())+Math.random().toFixed(8).slice(2)
  let state:State='waiting',release=()=>{},listed=true,shared=true
  try{db().setItem(key,id)}catch{
    listed=false
    // Full storage still holds a zoo that two tabs could fight over. Blocked storage holds nothing.
    try{db().getItem(key)}catch{shared=false}
  }
  function stop(){
    if(state==='leaving'||state==='resting')return
    if(state==='playing'){state='leaving';on.leave()}
    state='resting'
    on.rest()
    release()
  }
  function look(){
    if(!listed)return
    try{
      const asked=db().getItem(key)
      if(asked!==null&&asked!==id)stop()
    }catch{ /* Without storage there is nothing to share. */ }
  }
  function start(){
    look()
    if(state==='waiting'){state='playing';on.start()}
  }
  function hold(){
    start()
    if(state==='playing')return new Promise<void>(done=>{release=done})
  }
  // A lock that ends early was taken by another tab, because this one was asleep.
  // Some browsers refuse locks to a downloaded file. Those tabs go by the note.
  // Safari also ends the lock of a page that is closing. That page must not save anything more.
  let closing=false
  const ended=()=>{
    if(closing)return
    if(state==='waiting')setTimeout(start,settle);else stop()
  }
  const locks=(navigator as {locks?:LockManager}).locks
  if(!shared)setTimeout(start)
  else if(!locks)setTimeout(start,settle)
  else{
    const asking=new AbortController()
    const late=setTimeout(()=>{
      asking.abort()
      look()
      if(state==='waiting')locks.request(key,{steal:true},hold).catch(ended)
    },patience)
    locks.request(key,{signal:asking.signal},()=>{clearTimeout(late);return hold()}).catch(()=>{
      if(asking.signal.aborted)return
      clearTimeout(late);ended()
    })
  }
  window.addEventListener('storage',e=>{if(e.key===key)look()})
  window.addEventListener('pagehide',()=>{closing=true})
  window.addEventListener('pageshow',()=>{closing=false;look()})
  document.addEventListener('visibilitychange',look)
  return {
    playing(){look();return state==='playing'||state==='leaving'},
    resting:()=>state==='resting'
  }
}
