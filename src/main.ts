import {voiceBox,voicePanel} from './voice'
import {zooSaves,zooKey} from './systems/save'
import {takeTurn} from './systems/turn'
import {daylight,animalBox,outing,onGround,type Point,nameLimit,templates,capacity,exhibitCount,maxAnimals,sizeOf,fresh,upgrade,portable,safePictures,zones,appetite,feed,work,place,count,centers,habitats,spots,type Animal} from './zoo'
import {paint} from './map'
import {drawing} from './draw'
import {christmas} from './holiday'
import {pencil,paw,keeper,bowl,saveIcon,homes,festivePencil,festiveKeeper,holidayTree} from './art'
const el=(id:string)=>document.getElementById(id)!
const panel=el('panel') as HTMLDialogElement, contents=el('contents'), objects=el('objects')
// Only one open tab may save. Ask for the turn before reading the zoo.
const turn=takeTurn({start,leave,rest})
const slot=zooSaves(undefined,{playing:turn.playing,found,silent})
function starter(){
  try{return upgrade(JSON.parse(el('starter')?.textContent??'null'))}catch{return}
}
const current=slot.current()
let zoo=current??starter()??slot.legacy()??slot.history()[0]?.zoo??fresh(),offset=0,pending:Animal|undefined,openPen=-1,timer=0,stored=true,waiting=false
// Christmas mode only changes how the zoo looks. It never reads or writes the save.
const holiday=christmas(el('world'),el('holiday') as HTMLButtonElement,()=>{
  decorate();repaint();render()
  notify(holiday.on?'Merry Christmas! Tap the clock to see the lights at night.':'Welcome back to the original zoo!')
})
const helper=()=>holiday.on?festiveKeeper:keeper
function repaint(){
  const terrain=el('terrain') as HTMLCanvasElement
  holiday.light(terrain,paint(terrain,zoo,offset,undefined,holiday.on))
}
function decorate(){el('logo').innerHTML=holiday.on?festivePencil:pencil}
const pos=(x:number,y:number)=>'left:'+x/12+'%;top:'+y/7+'%'
const text=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function notify(msg:string){
  const t=el('toast');t.textContent=msg;t.hidden=false;clearTimeout(timer);timer=window.setTimeout(()=>t.hidden=true,3000)
}
// A visit starts when the pointer crosses the fence, or when a player taps a home.
// One player at a time prevents residents from talking over one another.
let player:HTMLAudioElement|undefined,near=-1,blocked=false
function quiet(){
  if(player){
    player.onended=player.onerror=null
    player.pause()
    player=undefined
  }
}
function speak(animals:Animal[]){
  quiet()
  const calls=animals.flatMap(a=>a.voice?[a.voice]:[])
  if(!calls.length||document.hidden)return
  const audio=player=new Audio()
  function next(){
    if(player!==audio)return
    const src=calls.shift()
    if(!src){quiet();return}
    audio.src=src
    audio.onended=next
    audio.onerror=()=>{if(player===audio)quiet()}
    audio.play().then(()=>{if(player===audio)blocked=false}).catch(error=>{
      if(player!==audio)return
      quiet()
      if(error.name==='NotAllowedError'){
        blocked=true
        notify('Tap a home to turn on animal sounds.')
      }
    })
  }
  next()
}
function approach(index:number,tap=false){
  if(panel.open||pending||document.hidden)return
  if(index===near&&!(tap&&blocked))return
  near=index
  if(index>=0&&(!blocked||tap))speak(zoo.pens[index].animals)
}
objects.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||e.buttons||panel.open||pending)return
  const rect=objects.getBoundingClientRect()
  const x=(e.clientX-rect.left)*1200/rect.width,y=(e.clientY-rect.top)*700/rect.height
  const local=centers.findIndex(([cx,cy],j)=>offset+j<zoo.pens.length&&
    Math.abs(x-cx)<=205&&Math.abs(y-cy)<=141)
  approach(local<0?-1:offset+local)
})
objects.addEventListener('pointerleave',()=>{if(!panel.open)near=-1})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){near=-1;quiet()}
  // Coming back from an older copy of the game, which can't tell this tab that it saved.
  else if(turn.playing()&&slot.moved())save()
})
window.addEventListener('pagehide',quiet)
function petButton(button:HTMLButtonElement,a:Animal){
  let active=-1,previous=0
  function love(x=50){
    const heart=document.createElement('span')
    heart.className='pop';heart.setAttribute('aria-hidden','true')
    heart.textContent='♥';heart.style.left=x+'%'
    button.append(heart)
    setTimeout(()=>heart.remove(),1500)
    previous=Date.now()
  }
  function pet(){
    love()
    el('petNote').textContent=a.name+' is enjoying the pets! ♥'
    speak([a])
  }
  button.onpointerdown=e=>{
    if(e.button!==0||active!==-1)return
    active=e.pointerId
    button.setPointerCapture(active)
    pet()
  }
  button.onpointermove=e=>{
    if(active!==e.pointerId||Date.now()-previous<170)return
    const box=button.getBoundingClientRect()
    love(Math.min(90,Math.max(10,(e.clientX-box.left)*100/box.width)))
  }
  button.onpointercancel=button.onlostpointercapture=button.onpointerup=()=>{active=-1}
  button.onclick=e=>{if(e.detail===0)pet()}
}
// The dial belongs to the zoo, so changing maps never resets the time.
el('help').insertAdjacentHTML('afterend',`<button id="clock" title="Skip to the next time of day">
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22" fill="var(--sky)" stroke="currentColor" stroke-width="2"/>
    <g class="sun"><path d="M24 6v4m0 26v4M7 23h4m26 0h4M12 11l3 3m18 18 3 3M12 35l3-3m18-18 3-3" stroke="#fffaac" stroke-width="3" stroke-linecap="round"/>
    <circle cx="24" cy="23" r="10" fill="#ffdb52" stroke="#fff8b8" stroke-width="2"/></g>
    <path class="moon" fill="#fff8c5" d="M26 8a14 14 0 1 0 12 19A15 15 0 0 1 26 8M34 9l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
    <path d="M5 33Q14 23 29 32L41 36Q22 56 5 33" fill="var(--hill)"/>
    <path d="M10 39Q26 25 43 31Q34 52 10 39" fill="var(--ridge)"/>
  </svg><span><strong id="time"></strong><small id="phase"></small></span></button>`)
const clock=el('clock')
const world=el('world')
world.insertAdjacentHTML('afterbegin',`<div id="light" aria-hidden="true"></div>
  <div id="fireflies" aria-hidden="true">${Array.from({length:42},(_,i)=>
    '<i style="left:'+((i*67+9)%98+1)+'%;top:'+((i*i*7+i*13)%94+3)+'%;animation-delay:-'+(i*.37)+'s"></i>').join('')}</div>`)
let baseTime=performance.now()
let baseMinute=zoo.minutes??360
function minute(){return (baseMinute+Math.floor((performance.now()-baseTime)*.006))%1440}
function paintSky(){
  const sky=daylight(minute())
  for(const k of ['night','dawn','dusk','noon'] as const)world.style.setProperty('--'+k,String(sky[k]))
  clock.dataset.phase=world.dataset.phase=sky.phase
  el('time').textContent=sky.time
  el('phase').textContent=sky.phase
  clock.title='Skip to '+daylight(sky.next).phase.toLowerCase()
}
function setTime(m:number){baseMinute=m;baseTime=performance.now();paintSky()}
clock.onclick=()=>{setTime(daylight(minute()).next);save()}
paintSky()
setInterval(paintSky,500)
function save(){
  zoo.minutes=minute()
  // A new tab waits a moment for its turn. A resting tab keeps its last changes safe in `guard`.
  if(!turn.playing()){waiting=true;return false}
  // An older copy of the game played on from this zoo. Show what it did instead of saving over it.
  if(slot.behind(zoo)){location.reload();return true}
  const wasStored=stored
  stored=slot.save(zoo)
  if(wasStored&&!stored)notify('Autosave unavailable. Tap the disk and save a file.')
  el('save').style.background=stored&&slot.guarded()?'':'#ffb180'
  if(stored&&!slot.guarded())exposed()
  return stored
}
// This tab has the turn. Anything the last tab saved on its way out is already on file.
function start(){
  if(slot.moved()&&!waiting)return location.reload()
  if(!current||waiting||!slot.signed()||!slot.guarded()){
    waiting=false
    save()
    if(!current&&(count(zoo)||zoo.draft))slot.checkpoint(zoo)
  }
  if(slot.waiting().length)silent()
}
// Save a name that is still being typed, unless another copy has saved since.
function leave(){if(slot.unsaved(zoo)&&!slot.moved())save()}
function rest(){
  quiet();cleanup();cleanup=()=>{}
  waiting=true
  away.showModal()
  guard()
}
// A resting tab never replaces the zoo on file. If the tab that is playing hasn't got this one,
// add it to the checkpoints, then look again later in case both tabs saved at the same moment.
function guard(){
  if(!waiting)return
  if(slot.kept(zoo))waiting=false
  safe=!waiting||slot.keep(zoo)
  if(safe)el('awayNote').textContent='Everything you made here is safe.'
  else if(!asked)el('awayNote').textContent='There was no room to keep this zoo here. Save a file first.'
}
let safe=true,asked=false
const away=el('away') as HTMLDialogElement
away.oncancel=e=>e.preventDefault()
el('keepFile').onclick=()=>{
  exportZoo();asked=true
  if(!safe)el('awayNote').textContent='Check that your file is in Downloads. Then tap Play here.'
}
el('here').onclick=()=>{
  guard()
  if(safe||asked)return location.reload()
  asked=true
  el('awayNote').textContent='This zoo is not saved yet. Save a file, or tap Play here again to leave it behind.'
}
// Another copy of the game saved a zoo with something this one doesn't have. Both are kept.
function found(){
  setTimeout(()=>{
    if(panel.open||turn.resting()){notify('We found another zoo! It is safe under Checkpoints.');return}
    show('You have two zoos!',`<p>Another tab saved a different zoo. Both are safe.</p>
      <p class="note">This is the one you made here. The other one is waiting under Checkpoints.</p>
      <div class="actions"><button id="mine">Keep playing</button><button id="other" class="sub">See the other zoo</button></div>`)
    el('mine').onclick=close
    el('other').onclick=saves
  })
}
// An older copy saved this zoo without a sound that was here. It waits outside the zoo until the player decides.
let asking=false
function silent(){
  asking=true;quiet()
  setTimeout(()=>{
    if(panel.open)notify('A sound is waiting for you to choose. Close this window first.')
    ask()
  })
}
function ask(){
  if(!asking||panel.open||turn.resting()||!slot.waiting().length)return
  show('A sound is waiting',waitingNote());decide()
}
function waitingNote(){
  const names=[...new Set(slot.waiting())],one=slot.waiting().length===1
  return `<p>An older copy of My Zoo saved this zoo without ${one?'a sound':'sounds'} from <b>${text(names.slice(0,3).join(', '))}</b>${names.length>3?' and more':''}.</p>
    <p class="note">Did you remove ${one?'it':'them'} there? Then delete ${one?'it':'them'} here too. If not, bring ${one?'it':'them'} back. Until you choose, nobody can hear ${one?'it':'them'}, and no file you save has ${one?'it':'them'}.</p>
    <div class="actions"><button id="bring">Bring back</button><button id="forget" class="sub">Delete</button></div>`
}
function decide(){
  asking=false
  el('bring').onclick=()=>{
    slot.bringBack(zoo);save();close()
    notify(slot.waiting().length?'Still waiting. That animal has another sound, or is not in this zoo.':'The sound is back!')
  }
  const forget=el('forget')
  forget.onclick=()=>{
    if(forget.textContent!=='Confirm delete'){forget.textContent='Confirm delete';return}
    slot.deleteSounds();save();close()
    notify('Deleted. Older files and checkpoints keep their copies.')
  }
}
// The zoo is saved, but an older copy in another tab could replace it, and there is no room for a sure spare.
let warned=false,hinted=false
function exposed(){
  if(warned)return
  setTimeout(()=>{
    if(warned||slot.guarded()||turn.resting())return
    if(panel.open){
      if(!hinted)notify('Storage is almost full. Tap the disk to read more.')
      hinted=true;return
    }
    warned=true
    show('Storage is almost full',`<p>${exposure}</p><div class="actions"><button id="export">Save a file</button><button id="mine" class="sub">Keep playing</button></div>`)
    el('export').onclick=exportZoo
    el('mine').onclick=close
  })
}
const exposure='Your zoo is saved, but there is not enough room left to protect it. An older copy of My Zoo in another tab could replace it. Close your other My Zoo tabs and save a file.'
// An older copy, or a tab that was asleep, may save without asking. Put this zoo back right away,
// in case this tab closes next. Whatever the other one added becomes a checkpoint.
window.addEventListener('storage',e=>{
  if(e.key!==zooKey||!turn.playing())return
  if(slot.late(zoo))location.reload()
  else if(slot.displaced())save()
})
let cleanup=()=>{}
function show(title:string,html:string,draw=false){
  cleanup();cleanup=()=>{}
  openPen=-1;panel.className=draw?'draw':''
  el('title').textContent=title;contents.innerHTML=html
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
function close(){cleanup();cleanup=()=>{};openPen=-1;panel.close();contents.innerHTML='';render();ask();if(stored&&!slot.guarded())exposed()}
el('close').onclick=close
panel.oncancel=e=>{e.preventDefault();close()}
el('save').innerHTML=saveIcon
el('holiday').innerHTML=holidayTree
decorate()
document.title='My Zoo 8 · Sunrise to starlight'
el('logo').insertAdjacentHTML('afterend','<i class="version" aria-hidden="true"></i>')
function draw(){
  quiet()
  pending=undefined
  show('Draw an animal · Pick a template or draw freely','',true)
  drawing(contents,zoo.draft,zoo.pencil===0,d=>{zoo.draft=d;save()},(name,art)=>{
    pending={name:name||'Animal '+(zoo.pencil+1),art,fed:0}
    close()
    if(zoo.pens.slice(offset,offset+4).every(p=>p.animals.length>=capacity)){
      const available=zoo.pens.findIndex(p=>p.animals.length<capacity)
      if(available>=0)visit(available-available%4)
    }
  })
}
function heart(i:number){
  if(i<offset||i>=offset+4)return
  i-=offset
  const p=document.createElement('span');p.className='pop';p.textContent='♥'
  p.style.cssText=pos(centers[i][0]+40,centers[i][1]-50)
  el('world').append(p);setTimeout(()=>p.remove(),1800)
}
function visit(start:number){
  quiet();near=-1
  offset=start
  repaint()
  render()
}
function choose(i:number){
  const pen=zoo.pens[i]
  show(pen.kind?'Change habitat':'Build an enclosure',
    '<p>'+(pen.kind?'Your animals and keeper stay here.':'Choose from 13 habitats.')+'</p><div class="habitats">'+
    habitats.map(h=>'<button class="choice" aria-pressed="'+(pen.kind===h)+'"><canvas aria-hidden="true"></canvas>'+h+'</button>').join('')+'</div>')
  panel.className='catalog'
  contents.querySelectorAll<HTMLButtonElement>('.choice').forEach((b,j)=>{
    paint(b.querySelector('canvas')!,zoo,0,habitats[j],holiday.on)
    b.onclick=()=>{
      pen.kind=habitats[j];save()
      repaint()
      if(pending)select(i);else{close();notify(pen.kind+' is ready!')}
    }
  })
}
function editAnimal(i:number,a:Animal){
  quiet()
  const others=zoo.pens.flatMap(p=>p.animals).filter(other=>other!==a)
  const companion=zoo.pens[i].animals.find(other=>other!==a)
  const options=others.map((other,j)=>`<option value="${j}" ${other===companion?'selected':''}>${text(other.name)} · ${sizeOf(other)}%</option>`).join('')
  show('Edit animal',`<label class="rename">Animal name <small>Up to ${nameLimit} letters</small>
      <input type="text" id="rename" maxlength="${nameLimit}" autocomplete="off" aria-label="Animal name"></label>
    <div class="scalePreview">
      <div><img src="${a.art}" alt="" id="subject"></div>
      ${others.length?'<div><img id="other" alt=""></div>':''}
    </div>
    ${others.length?`<label class="compare">Compare with <select id="compare">${options}</select></label>`:''}
    <div class="sizeLine"><label for="animalSize">Size <output id="percent"></output></label>
    <input type="range" min="15" max="125" step="5" id="animalSize" value="${sizeOf(a)}">
    <button id="resetSize" class="sub">Reset</button></div>
    ${voicePanel}<button class="green" id="done">Done</button>`)
  panel.className='editor'
  const rename=el('rename') as HTMLInputElement
  rename.value=a.name
  const original=a.name
  rename.oninput=()=>{a.name=rename.value.trim()||original}
  rename.onchange=()=>save()
  const compare=el('compare') as HTMLSelectElement|null
  if(compare){
    const refresh=()=>{
      const match=others[Number(compare.value)]
      const img=el('other') as HTMLImageElement
      img.src=match.art;img.style.transform='scale('+sizeOf(match)/100+')'
    }
    compare.onchange=refresh;refresh()
  }
  const slider=el('animalSize') as HTMLInputElement
  function resize(){
    el('subject').style.transform='scale('+Number(slider.value)/100+')'
    el('percent').textContent=slider.value+'%'
  }
  resize()
  slider.oninput=()=>{a.size=Number(slider.value);resize()}
  slider.onchange=()=>{save();render()}
  el('resetSize').onclick=()=>{slider.value='100';delete a.size;resize();save();render()}
  const stop=voiceBox(contents,a,save)
  cleanup=()=>{stop();save();render()}
  el('done').onclick=()=>select(i)
}
function select(i:number){
  const pen=zoo.pens[i]
  if(!pen.kind)return choose(i)
  if(pending){
    const a=pending
    a.fed=Date.now()-171000
    if(!place(zoo,i,a)){notify('That home is full. Pick another one.');return}
    pending=undefined;save();slot.checkpoint(zoo);close();heart(i);notify(a.name+' came to life!');return
  }
  show(pen.kind,pen.animals.map((a,j)=>`<div class="row"><button class="pet" aria-label="Pet ${text(a.name).replaceAll('"','&quot;')}"><img src="${a.art}" draggable="false" alt=""><span class="petLabel">♥ Pet</span></button><div>${text(a.name)}
    <progress max="100" value="${appetite(a,Date.now())}" aria-label="Fullness"></progress><small>${appetite(a,Date.now())>80?'Full tummy':appetite(a,Date.now())<=40?'Hungry':'Ready for a snack'}</small></div>
    <section class="animalButtons"><button class="feed" data-n="${j}">${bowl}Feed</button>
    <button class="editAnimal sub">${a.voice?'♫ ':''}Name, size &amp; voice</button></section></div>`).join('')+
    (pen.animals.length?'<p id="petNote" role="status">Tap or rub a picture to pet an animal.</p>':'')+
    (!pen.animals.length?'<p>This home is ready. Find a pencil and draw someone to live here!</p>':'')+
    (pen.keeper?'<p class="note">Your keeper feeds the animals in this home when they get hungry.</p>':'<button id="hire" class="green">'+helper()+'Hire a keeper</button><p class="note">Keepers feed hungry animals in their enclosure.</p>'))
  contents.insertAdjacentHTML('beforeend','<button class="green" id="change">Change habitat</button>')
  el('change').onclick=()=>choose(i)
  openPen=i
  contents.querySelectorAll<HTMLButtonElement>('.pet').forEach((b,j)=>petButton(b,pen.animals[j]))
  contents.querySelectorAll<HTMLButtonElement>('.editAnimal').forEach((b,j)=>b.onclick=()=>editAnimal(i,pen.animals[j]))
  contents.querySelectorAll<HTMLButtonElement>('.feed').forEach(b=>b.onclick=()=>{
    const a=pen.animals[Number(b.dataset.n)];speak([a]);feed(zoo,a,Date.now());save();close();heart(i);notify(a.name+' had a snack!')
  })
  if(!pen.keeper)el('hire').onclick=()=>{pen.keeper=true;work(zoo,Date.now());save();close();notify('Keeper hired for the '+pen.kind+'!')}
}
// Keep a walk through a redraw, without writing animation state into the save.
const walks=new WeakMap<Animal,ReturnType<typeof outing>&{since:number}>()
const still=window.matchMedia?.('(prefers-reduced-motion: reduce)')
still?.addEventListener('change',render)
function wander(button:HTMLButtonElement,home:number){
  const group=zoo.pens[home].animals
  button.querySelectorAll<HTMLElement>('.animal').forEach((body,j)=>{
    const animal=group[j],image=body.querySelector('img')!
    const initial:Point={x:.5+(j-(group.length-1)/2)*(group.length===2?.6:.39),y:j===1?.23:.78}
    const ground=(point:Point)=>onGround(sizeOf(animal),image.naturalWidth/image.naturalHeight,point)
    const frame=({x,y}:Point)=>({
      transform:`translate(${100*x/animalBox}%,${100*y/animalBox}%)`,
      zIndex:String(Math.round(y+60))
    })
    function begin(from:Point,previous?:ReturnType<typeof outing>['kind']){
      const neighbors=group.flatMap(a=>a!==animal&&walks.has(a)?[walks.get(a)!.to]:[])
      const walk={...outing(from,previous,neighbors),since:performance.now()}
      walks.set(animal,walk)
      return walk
    }
    function play(walk:ReturnType<typeof begin>){
      const path=walk.points.map(ground)
      const length=path.slice(1).reduce((total,p,i)=>total+Math.hypot(p.x-path[i].x,p.y-path[i].y),0)
      const duration=Math.max(1700,length*1000/walk.speed)+(walk.kind==='sniff'?900:0)
      const motion=body.animate(path.map(frame),{duration,fill:'forwards',easing:'ease-in-out'})
      motion.currentTime=Math.min(duration,performance.now()-walk.since)
      motion.onfinish=()=>{
        if(body.isConnected)play(begin(walk.to,walk.kind))
      }
    }
    function start(){
      if(!body.isConnected||!image.naturalHeight)return
      if(still?.matches||!body.animate){
        Object.assign(body.style,frame(ground(initial)))
        return
      }
      play(walks.get(animal)??begin(initial))
    }
    if(image.complete)start()
    else image.onload=start
  })
}
function render(){
  const n=count(zoo),pens=zoo.pens,room=n<spots.length
  el('stats').innerHTML=[[paw,n,'Animals'],[helper(),pens.filter(p=>p.keeper).length,'Keepers'],[bowl,zoo.meals,'Meals']].map(([ic,num,label])=>`<span class="stat" title="${label}">${ic}${num}<small>${label}</small></span>`).join('')
  el('zones').innerHTML=zones.map(start=>{
    const group=pens.slice(start,start+4)
    const hungry=group.some(p=>p.animals.some(a=>appetite(a,Date.now())<=40))
    const full=group.every(p=>p.animals.length>=capacity)
    return `<button aria-pressed="${start===offset}" class="sub ${start===offset?'green':''}"><span>Homes </span>${start+1}–${start+group.length}${pending&&full?'<small>Full</small>':hungry?bowl:''}</button>`
  }).join('')
  el('zones').querySelectorAll('button').forEach((b,j)=>b.onclick=()=>visit(zones[j]))
  objects.innerHTML=pens.slice(offset,offset+4).map((p,i)=>{
    const [x,y]=centers[i]
    const full=p.animals.length>=capacity
    const arrangement=full?'trio':p.animals.length===2?'pair':''
    return `<button class="place ${pending&&!full?'choose':''}" style="${pos(x,y)}" aria-label="${p.kind||'Build enclosure'} ${offset+i+1}">
    ${p.animals.map((a,j)=>`<span style="--animal-scale:${sizeOf(a)/100}" class="animal ${arrangement} resident-${j}"><img draggable="false" src="${a.art}" alt="${text(a.name).replaceAll('"','&quot;')}">${appetite(a,Date.now())<=40?'<span class="hungry">'+bowl+'</span>':''}</span>`).join('')}
    ${p.kind?'<span class="sign">'+(pending&&!full?'Move in':p.kind+' · '+p.animals.length+'/'+capacity)+'</span>':'<span class="build"><b>+</b> Build</span>'}</button>
    ${p.keeper?'<span class="walker" style="'+pos(x-138,y+102)+'">'+helper()+'</span>':''}`
  }).join('')
  objects.querySelectorAll<HTMLButtonElement>('.place').forEach((b,i)=>b.onclick=e=>{
    const index=offset+i
    if(e.detail===0||('pointerType' in e&&e.pointerType==='touch'))near=-1
    approach(index,true)
    select(index)
  })
  objects.querySelectorAll<HTMLButtonElement>('.place').forEach((button,i)=>wander(button,offset+i))
  if(room&&!pending){
    const [x,y]=spots[zoo.pencil]
    objects.insertAdjacentHTML('beforeend','<button id="pencil" class="pencil" aria-label="Pick up pencil" style="'+pos(x,y)+'">'+pencil+'</button>')
    el('pencil').onclick=draw
  }
  const needs=pens.findIndex(p=>p.animals.some(a=>appetite(a,Date.now())<=45))
  let title='Find the next pencil',sub='Pick a template or draw your own animal.',action='Hint',fn=()=>{el('pencil').focus();el('pencil').animate([{scale:1},{scale:1.6},{scale:1}],{duration:800,iterations:2});notify('Look for the sparkling yellow pencil!')}
  if(room&&pens.slice(offset,offset+4).every(p=>p.animals.length>=capacity)){
    const free=pens.findIndex(p=>p.animals.length<capacity)
    title='More room for animals!'
    sub='Find a pencil or visit a home with space.'
    action='Find space';fn=()=>visit(free-free%4)
  }
  if(pending){title='Choose a home for '+text(pending.name);sub='Pick any Homes tab, then tap an enclosure.';action='Keep drawing';fn=draw}
  else if(zoo.draft){title='Your drawing is waiting';sub='Pick up right where you left off.';action='Keep drawing';fn=draw}
  else if(!n){title='Find the glowing pencil!';sub='Tap it to draw your saltwater crocodile.'}
  else if(needs>=0&&action!=='Build'){title='Snack time!';sub='Tap an animal to feed it or hire a keeper.';action='Feed';fn=()=>{visit(needs-needs%4);select(needs)}}
  else if(!room){title='Your zoo is full!';sub='Tap a home to visit your animals.';action='Visit';fn=()=>select(offset)}
  el('taskIcon').innerHTML=pending?homes[0]:needs>=0?bowl:room?pencil:paw
  el('task').innerHTML=title+'<small>'+sub+'</small>'
  el('action').textContent=action;el('action').onclick=fn
}
el('help').onclick=()=>show('How to play','<p>1. Find the sparkling pencil. Pick one of '+templates.length+' templates or Free draw. Only your own marks become an animal.</p><p>2. Pick a home. Tap + Build to see all 13 habitats. Each holds up to '+capacity+' animals.</p><p>3. Move near a fence or tap a home to hear recorded sounds. Rub an animal’s picture to pet it. Tap Feed to hear it again or hire a keeper. Tap Name, size &amp; voice to rename an animal, change its size or record a noise. Tap Play to hear it again.</p><p>4. Find the next pencil. Use the Homes tabs for '+exhibitCount+' exhibits and '+maxAnimals+' animals. Tap a home to change its habitat.</p><p class="note">A zoo day lasts four minutes. Tap the clock to skip to sunrise, noon, sunset or night. Tap the tree to turn Christmas on or off, then visit at night to see the lights. The save button keeps a copy of your zoo.</p>')
function zooCounts(data:typeof zoo,separator:string){
  const animals=count(data)
  return `${animals} animal${animals===1?'':'s'}${separator}${data.meals} meal${data.meals===1?'':'s'}`
}
function confirmLoad(data:typeof zoo){
  show('Open this zoo?',`<p>This zoo has ${zooCounts(data,' and ')}${data.draft?' plus a drawing in progress':''}. It will replace the zoo on screen.</p>
    <p class="note">Save a file first to keep a permanent copy of your current zoo.</p>
    <div class="actions"><button id="cancel" class="sub">Go back</button><button id="accept">Open zoo</button></div>`)
  el('cancel').onclick=saves
  el('accept').onclick=()=>{
    slot.checkpoint(zoo)
    zoo=data;setTime(zoo.minutes??360);pending=undefined;save();visit(0);close()
  }
}
function exportZoo(){
  const a=document.createElement('a')
  zoo.minutes=minute()
  a.download='My-Zoo-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  // Save only what the game knows. Another version may have left something else in a restored checkpoint.
  a.href=URL.createObjectURL(new Blob([JSON.stringify(portable(slot.settled(upgrade(zoo)??zoo)))],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
function saves(){
  save()
  const records=slot.history()
  show('Your zoo',`<p>${!stored?'Autosave is off. Save a file before you leave.':slot.guarded()?'Autosaved in this browser.':exposure}</p>
    <p class="note">Save a file downloads this zoo, including the current drawing, sizes and any kept voices. Keep it private. Load it after an update.</p>
    <div class="actions"><button id="export">Save a file</button><button id="load" class="sub">Load a file</button></div>
    <input hidden type="file" id="file" accept=".json"><p id="error" role="alert"></p>
    ${slot.waiting().length?'<h3>A sound is waiting</h3>'+waitingNote():''}
    <h3>Checkpoints</h3><p class="note">A checkpoint keeps the same zoo here in this browser. Adding an animal makes one too. Up to four fit here. Older ones roll off.</p>
    <button id="checkpoint" class="green">Make checkpoint</button>
    ${records.map(({time,zoo:z,other})=>`<div class="row"><div>${other?'<b>From another tab</b><br>':''}${zooCounts(z,' · ')}${z.draft?' · Drawing':''}<br><small>${new Date(time).toLocaleString()}</small></div><button class="restore sub">Restore</button></div>`).join('')}`)
  contents.querySelectorAll<HTMLButtonElement>('.restore').forEach((b,i)=>b.onclick=()=>confirmLoad(records[i].zoo))
  el('checkpoint').onclick=()=>{
    zoo.minutes=minute()
    if(slot.checkpoint(zoo)){saves();el('checkpoint').textContent='Checkpoint saved ✓'}
    else el('error').textContent='No room for a checkpoint. Use Save a file.'
  }
  if(slot.waiting().length)decide()
  el('export').onclick=exportZoo
  const file=el('file') as HTMLInputElement
  el('load').onclick=()=>file.click()
  file.onchange=async()=>{
    const f=file.files?.[0];if(!f)return
    try{
      if(f.size>(maxAnimals+1)*1450000)throw Error()
      const data=upgrade(JSON.parse(await f.text()))
      if(!data||!safePictures(data))throw Error()
      if(file.isConnected)confirmLoad(data)
    }catch{if(file.isConnected){el('error').textContent='Choose a zoo file you saved in this game.';file.value=''}}
  }
}
el('save').onclick=saves
visit(0)
if(count(zoo)&&!current)notify('Tap the clock to skip to noon!')
let last=Date.now()
setInterval(()=>{
  // Keepers in a resting tab rest too.
  if(!turn.playing()){if(turn.resting())guard();return}
  const now=Date.now()
  const served=work(zoo,now)
  if(served.length){save();served.forEach(heart)}
  if(openPen>=0 && served.includes(openPen)){
    // Leave an ongoing petting gesture intact while a keeper serves a meal.
    contents.querySelectorAll<HTMLProgressElement>('progress').forEach((bar,j)=>{
      const value=appetite(zoo.pens[openPen].animals[j],now)
      bar.value=value
      bar.nextElementSibling!.textContent=value>80?'Full tummy':value<=40?'Hungry':'Ready for a snack'
    })
  }
  if(served.length||zoo.pens.some(p=>p.animals.some(a=>[40,45].some(t=>(appetite(a,last)>t)!==(appetite(a,now)>t)))))render()
  last=now
},3000)
