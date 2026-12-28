export const habitats = ['Lagoon', 'Meadow', 'Desert', 'Swamp', 'Jungle', 'Forest', 'Savanna', 'Mountains', 'Arctic', 'Coral Reef', 'Prairie', 'Taiga', 'Tundra'] as const
export const guideGroups={
  Classics:['Crocodile','Fox','Stegosaurus','Frog','Owl','Toucan','Dragonfly','Butterfly'],
  Mammals:['Giraffe','Elephant','Cat','Rabbit','Panda'],
  Reptiles:['Snake','Tortoise','Chameleon','Gecko'],
  'Birds & bugs':['Penguin','Flamingo','Hummingbird','Bee','Ladybug'],
  Water:['Seahorse','Octopus','Jellyfish','Manta ray','Axolotl','Crab'],
  Fantasy:['Sprout','Star puff','Cloud dragon'],
  Winter:['Polar bear','Reindeer','Arctic hare','Snowy owl','Walrus','Gingerbread creature']
} as const
export const templates=Object.values(guideGroups).flat()
export type Template = typeof templates[number]
// Add every new guide here as well as to its group. See `portable` below.
export const newerGuides:readonly Template[]=guideGroups.Winter
export type Habitat = typeof habitats[number]
export interface Animal {name:string; art:string; fed:number; size?:number; voice?:string}
export const sizeOf=(a:Animal)=>a.size??100
export const nameLimit=80
export const voiceLimit=200000
export function validVoice(v:unknown):v is string{
  return typeof v==='string' && v.length<=voiceLimit &&
    /^data:audio\/(webm|mp4|ogg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)
}
export interface Pen {kind:Habitat|null; keeper:boolean; animals:Animal[]}
export interface Zoo {minutes?:number; pens:Pen[]; pencil:number; meals:number; draft?:{art:string;name:string;guide:boolean;template?:Template}}
export const exhibitCount=18
export const capacity=3
export const maxAnimals=exhibitCount*capacity
const hidingPlaces = [[457,274],[1010,421],[174,546],[717,151],[781,347],[213,79],[504,590],[963,170],
  [568,109],[99,370],[486,458],[795,288],[1023,598],[338,351],[141,133],[674,519],
  [357,608],[1052,297],[783,106],[127,463]]
// Shift the pencil on later laps without covering the signs or moving off the map.
export const spots=Array.from({length:maxAnimals},(_,i)=>{
  const [x,y]=hidingPlaces[i%hidingPlaces.length]
  const shift=[0,32,-32][Math.floor(i/hidingPlaces.length)]
  return [x+shift,y]
})
export const zones = Array.from({length:Math.ceil(exhibitCount/4)},(_,i)=>i*4)
export const centers = [[310,177],[884,177],[310,523],[884,523]]
export const count = (z:Zoo) => z.pens.reduce((a,p)=>a+p.animals.length,0)
export function fresh():Zoo {
  return {pencil:0,meals:0,pens:Array.from({length:exhibitCount},(_,i)=>({kind:i===0?'Lagoon':null,keeper:false,animals:[]}))}
}
export function valid(z:any):z is Zoo {
  const picture=(a:any)=>a && typeof a.name==='string' && a.name.length<=nameLimit &&
    typeof a.art==='string' && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(a.art) && a.art.length<1200000
  return !!z && (z.minutes===undefined||(Number.isInteger(z.minutes)&&z.minutes>=0&&z.minutes<1440)) && Array.isArray(z.pens) && z.pens.length===exhibitCount && z.pens.every((p:any)=> p &&
    (p.kind===null || habitats.includes(p.kind)) && typeof p.keeper==='boolean' &&
    Array.isArray(p.animals) && p.animals.length<=capacity && (p.kind || (!p.keeper&&!p.animals.length)) &&
    p.animals.every((a:any)=>picture(a)&&Number.isFinite(a.fed)&&a.fed>=0&&
      (a.size===undefined||(Number.isInteger(a.size)&&a.size>=15&&a.size<=125))&&
      (a.voice===undefined||validVoice(a.voice)))) &&
    Number.isInteger(z.pencil) && z.pencil===count(z) && Number.isSafeInteger(z.meals) && z.meals>=0 &&
    (z.draft===undefined || (picture(z.draft)&&typeof z.draft.guide==='boolean'&&
      (z.draft.template===undefined||templates.includes(z.draft.template))&&z.pencil<spots.length))
}
// Copies of the game from before the Winter guides share this browser's save. They refuse a whole
// zoo when its drawing names a guide they don't know, then write an earlier zoo over it.
// So a drawing on a newer guide is stored as a free drawing, which every copy accepts, with a note
// of its guide beside it. Use this for anything another copy of the game might read.
export function portable(z:Zoo){
  const {draft}=z
  if(!draft?.template||!newerGuides.includes(draft.template))return z
  const {template,guide,...rest}=draft
  return {...z,draft:{...rest,guide:false,newer:{template,guide}}}
}
// Put the guide back. An older copy drops the note when it saves, but keeps the drawing's name,
// which is the guide's name unless the player changed it. Such a drawing has no guide of its own.
export function traced(z:Zoo):Zoo{
  const draft=z.draft as (NonNullable<Zoo['draft']>&{newer?:{template?:unknown;guide?:unknown}})|undefined
  if(!draft||draft.template)return z
  const {newer,...rest}=draft
  const template=newerGuides.find(t=>t===(newer?.template??draft.name))
  return template?{...z,draft:{...rest,guide:newer?.guide!==false,template}}:z
}
// Never mutate an earlier save. Keep the original four or ten homes in their exact positions.
export function upgrade(value:unknown):Zoo|undefined {
  if(!value || typeof value!=='object' || !('pens' in value) || !Array.isArray(value.pens))return
  const pens=value.pens.slice()
  if(pens.length===4){
    pens.forEach((p,i)=>{if(p?.kind==='Dunes')pens[i]={...p,kind:'Desert'}})
  }
  if(pens.length===4||pens.length===10)pens.push(...fresh().pens.slice(pens.length))
  const stored={...value,pens}
  if(!valid(stored))return
  const z=traced(stored)
  // Copy only recognized game data into the new slot.
  return {minutes:z.minutes,pencil:z.pencil,meals:z.meals,pens:z.pens.map(p=>({
    kind:p.kind,keeper:p.keeper,animals:p.animals.map(({name,art,fed,size,voice})=>({name,art,fed,size,voice}))
  })),draft:z.draft && {name:z.draft.name,art:z.draft.art,guide:z.draft.guide,template:z.draft.template}}
}
// A tiny PNG can unpack into an enormous picture. Read its header before loading a file.
// Only imports use this check. A stored zoo must never be refused and overwritten.
export const pixelLimit=2048*2048
export function safePictures(z:Zoo){
  const start='data:image/png;base64,'.length
  const pictures=z.pens.flatMap(p=>p.animals.map(a=>a.art))
  if(z.draft)pictures.push(z.draft.art)
  return pictures.every(art=>{
    try{
      const head=atob(art.slice(start,start+32))
      if(head.length<24||!head.startsWith('\x89PNG\r\n\x1a\n')||head.slice(12,16)!=='IHDR')return false
      const number=(at:number)=>[0,1,2,3].reduce((n,i)=>n*256+head.charCodeAt(at+i),0)
      const pixels=number(16)*number(20)
      return pixels>0&&pixels<=pixelLimit
    }catch{return false}
  })
}
// Does `a` have everything a player would miss from `b`? Meals, hunger and the clock don't count.
export function holds(a:Zoo,b:Zoo){
  const same=(x:Animal,y:Animal)=>x.name===y.name&&x.art===y.art&&x.voice===y.voice&&sizeOf(x)===sizeOf(y)
  return b.pens.every((p,i)=>{
    const home=a.pens[i]
    return (!p.kind||p.kind===home.kind)&&(!p.keeper||home.keeper)&&
      p.animals.length<=home.animals.length&&p.animals.every(x=>home.animals.some(y=>same(x,y)))
  })&&(!b.draft||b.draft.art===a.draft?.art)
}
export function place(z:Zoo, index:number, animal:Animal) {
  const p=z.pens[index]
  if(!p?.kind || p.animals.length>=capacity || z.pencil>=spots.length) return false
  p.animals.push(animal)
  z.pencil++
  delete z.draft
  return true
}
export const appetite=(a:Animal,now:number)=>Math.max(0,Math.min(100,100-Math.floor((now-a.fed)/3000)))
export function feed(z:Zoo,a:Animal,now:number) {a.fed=now;z.meals++}
export function work(z:Zoo,now:number) {
  const served:number[]=[]
  z.pens.forEach((p,i)=>{
    if(p.keeper) for(const a of p.animals) if(appetite(a,now)<=40) {
      feed(z,a,now)
      if(!served.includes(i)) served.push(i)
    }
  })
  return served
}

// Map coordinates relative to the middle of a 360 × 224 exhibit.
// The moving box is 34% of its width. The drawing sits on the bottom edge.
export const animalBox=360*.34
export function onGround(size:number,aspect:number,{x,y}:Point){
  const side=animalBox*size/100
  const width=side*Math.min(1,aspect),height=side*Math.min(1,1/aspect)
  // Two rectangles inside the rounded fence. Tall animals use the deeper middle.
  const tall=height>133
  const reach=(tall?113:138)-Math.max(width/2,side*.39)
  const back=Math.max(tall?-99+height:-88+height,-56)
  const front=tall?59:54
  return {x:(2*x-1)*reach,y:back+y*(front-back)}
}

// Pick a new destination for each short outing, in normalized pen coordinates.
// Every waypoint and control point is inside the pen, as are the curves between them.
export type Point={x:number;y:number}
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,(a.y-b.y)*.65)
export const routes=['stroll','bend','zigzag','sniff'] as const
type Route=typeof routes[number]
export function outing(from:Point,previous?:Route,neighbors:Point[]=[],random=Math.random){
  const choices=routes.filter(kind=>kind!==previous)
  const kind=choices[Math.floor(random()*choices.length)]
  const pick=()=>({x:.02+.96*random(),y:.02+.96*random()})
  let to=pick()
  for(let i=0;i<12;i++){
    if(distance(from,to)>.32&&neighbors.every(p=>distance(p,to)>.26))break
    to=pick()
  }
  if(distance(from,to)<.22)to={x:from.x>.5?.06:.94,y:random()}
  const side=random()<.5?.04:.96
  const turn={x:random(),y:side}
  const first={x:mix(from,to,.34).x,y:side}
  const second={x:mix(from,to,.68).x,y:1-side}
  const stop=mix(mix(from,to,.5),pick(),.4)
  const points=Array.from({length:25},(_,i)=>{
    const t=i/24
    switch(kind){
      case 'stroll':return mix(from,to,t)
      case 'bend':return mix(mix(from,turn,t),mix(turn,to,t),t)
      case 'zigzag':return t<1/3?mix(from,first,3*t):t<2/3?mix(first,second,3*t-1):mix(second,to,3*t-2)
      case 'sniff':return t<.375?mix(from,stop,t/.375):t<.625?stop:mix(stop,to,(t-.625)/.375)
    }
  })
  return {kind,points,to,speed:26+random()*19}
}

// Six zoo minutes per second. Feeding and keeper timers use real time.
export function daylight(minutes:number){
  const m=Math.floor(minutes)%1440,h=m/60
  const phase=h<5||h>=20?'Night':h<7.5?'Sunrise':h<11?'Morning':h<13?'Noon':h<17?'Afternoon':'Sunset'
  const peak=(center:number,radius:number)=>Math.max(0,1-Math.abs(h-center)/radius)
  const night=Math.min(1,Math.max(0,(7.5-h)/3,(h-17)/3.5))
  const time=(Math.floor(h)%12||12)+':'+String(m%60).padStart(2,'0')+(h<12?' AM':' PM')
  const next=h<5||h>=20?360:h<11?720:h<17?1080:1320
  return {time,phase,next,night,dawn:peak(6,2.5),dusk:peak(18.25,2.75),noon:peak(12,4)}
}
