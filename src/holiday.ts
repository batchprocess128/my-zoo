import {sleigh} from './art'
import type {Shine} from './festive'

// Christmas mode is a look, not part of the zoo. Its one setting never enters a save file.
export const holidayKey='game-studio:draw-zoo:holiday'
// Christmas arrives by itself in December. Once a player chooses, their choice wins all year.
export function isFestive(choice:string|null,today=new Date()){
  return choice==='on'||(choice!=='off'&&today.getMonth()===11)
}

// Draw snowflakes once on a sheet twice as tall as the map. The lower half repeats the upper
// half, so CSS can slide the sheet down forever without redrawing a single flake.
function sheet(canvas:HTMLCanvasElement,count:number,small:number,large:number){
  const w=canvas.width=1100,h=canvas.height=1168,period=h/2
  const c=canvas.getContext('2d')!
  c.lineCap='round'
  let seed=count*7919
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<count;i++){
    const x=20+rnd()*(w-40),y=rnd()*period,r=small+(large-small)*rnd()**2,turn=rnd()*Math.PI
    for(const top of [y-period,y,y+period,y+2*period]){
      if(top<-r-4||top>h+r+4)continue
      if(r>6){
        for(const [col,line] of [['#7fb0d066',r*.42],['#ffffff',r*.24]] as const){
          c.beginPath();c.strokeStyle=col;c.lineWidth=line
          for(let k=0;k<6;k++){
            const a=turn+k*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a)
            c.moveTo(x,top);c.lineTo(x+dx*r,top+dy*r)
            for(const side of [-.7,.7]){
              c.moveTo(x+dx*r*.55,top+dy*r*.55)
              c.lineTo(x+dx*r*.55+Math.cos(a+side)*r*.34,top+dy*r*.55+Math.sin(a+side)*r*.34)
            }
          }
          c.stroke()
        }
      }else{
        c.fillStyle='#7fb0d055';c.beginPath();c.arc(x,top,r+1,0,Math.PI*2);c.fill()
        c.fillStyle='#fffffff2';c.beginPath();c.arc(x,top,r,0,Math.PI*2);c.fill()
      }
    }
  }
}

// Lamplight brings back the daytime colors of the map around it. Everything is painted once
// per visit. The game clock fades the layers in, and CSS makes the bulbs twinkle.
function illuminate(terrain:HTMLCanvasElement,layers:HTMLCanvasElement[],{lamps,auroras}:Shine){
  // Only the snowy habitats have northern lights.
  layers[1].hidden=!auroras.length
  const [steady,sky,...blinking]=layers.map(canvas=>{
    canvas.width=1200;canvas.height=700
    return canvas.getContext('2d')!
  })
  function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,strength:number){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    const alpha=(a:number)=>color+Math.round(255*a*strength).toString(16).padStart(2,'0')
    g.addColorStop(0,alpha(1));g.addColorStop(.42,alpha(.5));g.addColorStop(1,alpha(0))
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const l of lamps)glow(steady,l.x,l.y,l.pool,'#ffffff',l.blink<0?1:.6)
  steady.globalCompositeOperation='source-in'
  steady.drawImage(terrain,0,0,1200,700)
  steady.globalCompositeOperation='source-atop'
  steady.fillStyle='#ffa23c30';steady.fillRect(0,0,1200,700)
  steady.globalCompositeOperation='source-over'
  for(const l of lamps){
    const c=blinking[l.blink]??steady
    glow(c,l.x,l.y,l.blink<0?l.pool*.62:l.size*6+4,l.color,l.blink<0?.34:.72)
    if(l.size<2&&l.blink<0)continue
    glow(c,l.x,l.y,l.size*2.1,'#fffbe6',1)
  }
  // Northern lights: overlapping rays along two waving curtains.
  const tints=[[86,255,190],[120,255,150],[90,225,255],[190,140,255]]
  sky.globalCompositeOperation='lighter'
  for(const {x,y} of auroras)for(const [drop,reach,strength] of [[0,150,.34],[17,118,.26]])for(let dx=-reach;dx<=reach;dx+=3){
    const t=(dx+reach)/(2*reach),k=t*(tints.length-1),n=Math.min(tints.length-2,Math.floor(k))
    const mix=tints[n].map((v,i)=>Math.round(v+(tints[n+1][i]-v)*(k-n)))
    const foot=y+drop+Math.sin(dx*.045+drop)*9,tall=34+15*Math.sin(dx*.11+drop)+9*Math.sin(dx*.37)
    const g=sky.createLinearGradient(0,foot-tall,0,foot+8),edge=Math.sin(Math.PI*t)
    const alpha=(a:number)=>`rgba(${mix},${(a*strength*edge*(.72+.28*Math.sin(dx*.23))).toFixed(3)})`
    g.addColorStop(0,alpha(0));g.addColorStop(.72,alpha(1));g.addColorStop(1,alpha(0))
    sky.fillStyle=g;sky.fillRect(x+dx-5,foot-tall,10,tall+8)
  }
}

export function christmas(world:HTMLElement,button:HTMLButtonElement,changed:()=>void){
  let choice:string|null=null
  try{choice=localStorage.getItem(holidayKey)}catch{ /* The month decides without storage. */ }
  let on=isFestive(choice)
  // Nothing here can take a tap. The glow sits above the night sky and below the animals.
  world.insertAdjacentHTML('beforeend',`<div id="glow" class="festive" aria-hidden="true">${'<canvas></canvas>'.repeat(4)}</div>
    <div class="festive snow far" aria-hidden="true"><canvas></canvas></div>
    <div class="festive snow middle" aria-hidden="true"><canvas></canvas></div>
    <div class="festive snow near" aria-hidden="true"><canvas></canvas></div>
    <div id="sleigh" class="festive" aria-hidden="true">${sleigh}</div>`)
  const layers=[...world.querySelectorAll<HTMLCanvasElement>('#glow canvas')]
  const sheets=[...world.querySelectorAll<HTMLCanvasElement>('.snow canvas')]
  function dress(){
    document.body.dataset.holiday=on?'on':'off'
    button.setAttribute('aria-pressed',String(on))
    button.title=on?'Back to the original zoo':'Turn on Christmas'
    // An empty canvas gives its memory back while the original zoo is showing.
    if(!on)for(const canvas of [...layers,...sheets])canvas.width=canvas.height=0
    else{
      sheet(sheets[0],120,1.6,3.2);sheet(sheets[1],64,2.4,5.6);sheet(sheets[2],11,6.4,13)
    }
  }
  button.onclick=()=>{
    on=!on
    try{localStorage.setItem(holidayKey,on?'on':'off')}catch{ /* The choice lasts for this visit. */ }
    dress();changed()
  }
  dress()
  return {
    get on(){return on},
    light(terrain:HTMLCanvasElement,shine?:Shine){if(shine)illuminate(terrain,layers,shine)}
  }
}
