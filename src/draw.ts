import {tracing} from './art'
import {nameLimit,templates,guideGroups,type Template,type Zoo} from './zoo'
// Each column runs from light to dark. Keep all twelve original colors.
const colors=[
  ['White','#ffffff'],['Light gray','#d9dce0'],['Cream','#ffeaca'],['Lemon','#fff591'],
  ['Peach','#ffba82'],['Coral','#ff9890'],['Blush','#ffbfdf'],['Lilac','#dcbaff'],
  ['Periwinkle','#acbeff'],['Ice blue','#99dbff'],['Seafoam','#a2f5ea'],['Mint','#adeda8'],
  ['Pale lime','#e1f597'],['Rose dust','#e9a3ab'],
  ['Silver','#acb5c1'],['Gray','#80858f'],['Tan','#cd975f'],['Sun','#ffd23f'],
  ['Orange','#fa8b29'],['Red','#ef4743'],['Pink','#ef74a8'],['Purple','#9253ca'],
  ['Indigo','#5956c6'],['Ocean','#2b7cdb'],['Sky','#38c9cf'],['Leaf','#459447'],
  ['Lime','#98d353'],['Wine','#a42d55'],
  ['Black','#111117'],['Charcoal','#454954'],['Brown','#96542e'],['Gold','#c48a11'],
  ['Rust','#b54b18'],['Dark red','#b21a24'],['Berry','#a61765'],['Plum','#54227e'],
  ['Midnight','#28205f'],['Navy','#143e88'],['Teal','#006a72'],['Ink','#193d35'],
  ['Olive','#596f16'],['Maroon','#760f30']
]
type Draft=NonNullable<Zoo['draft']>
type Tool='Draw'|'Fill'|'Erase'
function fill(ctx:CanvasRenderingContext2D,x:number,y:number,color:string){
  const {width:w,height:h}=ctx.canvas
  const image=ctx.getImageData(0,0,w,h)
  const data=new Uint32Array(image.data.buffer)
  const start=y*w+x, from=data[start]
  const rgba=new Uint8ClampedArray([parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16),255])
  const to=new Uint32Array(rgba.buffer)[0]
  if(from===to)return
  const pixels=image.data
  const transparent=pixels[start*4+3]===0
  const stack=[start]
  data[start]=to
  function visit(n:number,diagonal=false){
    if(data[n]===from){
      if(!diagonal){data[n]=to;stack.push(n)}
      return
    }
    // Paint behind the translucent edge of a stroke, without crossing it.
    const i=n*4, alpha=pixels[i+3]
    if(!transparent||alpha===0||alpha===255)return
    for(let k=0;k<3;k++)pixels[i+k]=(pixels[i+k]*alpha+rgba[k]*(255-alpha))/255
    pixels[i+3]=255
  }
  while(stack.length){
    const n=stack.pop()!
    const left=n%w!==0,right=n%w!==w-1
    if(left)visit(n-1)
    if(right)visit(n+1)
    if(n>=w){
      visit(n-w)
      if(transparent&&left)visit(n-w-1,true)
      if(transparent&&right)visit(n-w+1,true)
    }
    if(n+w<data.length){
      visit(n+w)
      if(transparent&&left)visit(n+w-1,true)
      if(transparent&&right)visit(n+w+1,true)
    }
  }
  ctx.putImageData(image,0,0)
}
// Clip the transparent margins so small sketches can walk around at full size.
function crop(canvas:HTMLCanvasElement){
  const {width:w,height:h}=canvas
  const data=canvas.getContext('2d')!.getImageData(0,0,w,h).data
  let l=w,t=h,r=-1,b=-1
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>10){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  if(r<0)return ''
  const out=document.createElement('canvas')
  const scale=Math.min(1,420/(r-l+1),280/(b-t+1))
  out.width=Math.ceil((r-l+1)*scale)+6;out.height=Math.ceil((b-t+1)*scale)+6
  out.getContext('2d')!.drawImage(canvas,l,t,r-l+1,b-t+1,3,3,out.width-6,out.height-6)
  return out.toDataURL()
}
export function drawing(root:HTMLElement,draft:Draft|undefined,first:boolean,store:(d:Draft)=>void,finish:(name:string,art:string)=>void){
  let template:Template=draft?.template??'Crocodile'
  let show=draft?.guide??first
  const label=(t:Template)=>t==='Crocodile'?'Saltwater crocodile':t
  const groups=Object.entries(guideGroups)
  const groupOf=(t:Template)=>groups.findIndex(([,list])=>(list as readonly Template[]).includes(t))
  root.innerHTML=`<div class="drawingTools">
    <div id="categories" role="group" aria-label="Guide collections">
    ${groups.map(([group],i)=>'<button class="sub" data-group="'+i+'">'+group+'</button>').join('')}
    </div><div class="tracers" role="group" aria-label="Animal templates">
    <button id="free" class="sub">Free draw</button>
    ${templates.map(t=>'<button class="sub" data-template="'+t+'">'+tracing(t).replace('class="guide"','class="mini"')+t+'</button>').join('')}
    </div><div class="tools">
    <button id="undo" disabled>↶ Undo</button><button id="redo" disabled>↷ Redo</button>
    <button id="guide">Guide</button><span class="spacer"></span>
    <button data-tool="Draw">Draw</button><button data-tool="Fill" title="Color a closed shape">Fill</button><button data-tool="Erase">Erase</button>
    <button id="clear" title="Clear drawing" disabled>Clear</button>
    </div>
    <div class="paper">${tracing(template)}<canvas id="pad" width="900" height="450" aria-label="Drawing paper"></canvas></div>
    <div class="palette"><div class="colors">${colors.map(([name,col])=>'<button class="swatch" style="background:'+col+'" title="'+name+'" aria-label="'+name+'"></button>').join('')}</div>
    <div class="brush"><label>Mix <input type="color" id="mix" aria-label="Mix your own color" value="#193d35"></label>
    <label>Brush <input type="range" min="3" max="52" value="12" id="size"></label></div></div>
    <p class="note" id="hint"></p></div>
    <div class="actions"><label><input type="text" id="name" placeholder="Name (up to ${nameLimit} letters)" maxlength="${nameLimit}" aria-label="Animal name" autocomplete="off"></label>
    <button id="ready" class="green" disabled>Pick a home →</button></div>`
  const get=<T extends HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!
  const pad=get<HTMLCanvasElement>('pad'),ctx=pad.getContext('2d',{willReadFrequently:true})!
  const name=get<HTMLInputElement>('name'), undo=get<HTMLButtonElement>('undo'), redo=get<HTMLButtonElement>('redo'), ready=get<HTMLButtonElement>('ready')
  const size=get<HTMLInputElement>('size'), toggle=get('guide')
  const clear=get<HTMLButtonElement>('clear')
  const strokes:ImageData[]=[]
  let pos=-1, color='#193d35', tool:Tool='Draw', loaded=!draft
  name.value=draft?.name??(first?'Saltwater crocodile':'')
  let active=-1,last=[0,0],ink=''
  function persist(){
    if(!loaded || !root.contains(pad)) return
    store({art:pad.toDataURL(),name:name.value,guide:show,template})
  }
  function refresh(){
    undo.disabled=pos<1;redo.disabled=pos===strokes.length-1
    ink=crop(pad);ready.disabled=!ink;clear.disabled=!ink
  }
  function snapshot(){
    strokes.splice(pos+1)
    strokes.push(ctx.getImageData(0,0,900,450))
    if(strokes.length>18)strokes.shift()
    pos=strokes.length-1
    refresh()
  }
  function move(by:number){
    if(!strokes[pos+by])return
    pos+=by;ctx.putImageData(strokes[pos],0,0);refresh();persist()
  }
  function browse(index:number){
    root.querySelectorAll<HTMLButtonElement>('[data-group]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    root.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(b=>{
      b.hidden=groupOf(b.dataset.template as Template)!==index
    })
  }
  root.querySelectorAll<HTMLButtonElement>('[data-group]').forEach((b,i)=>b.onclick=()=>browse(i))
  browse(groupOf(template))
  function controls(){
    root.querySelector<SVGElement>('.guide')!.style.display=show?'block':'none'
    get<HTMLInputElement>('mix').value=color
    get('free').setAttribute('aria-pressed',String(!show))
    root.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(b=>b.setAttribute('aria-pressed',String(show&&b.dataset.template===template)))
    toggle.textContent=show?'Hide guide':'Show guide'
    toggle.classList.toggle('on',show);toggle.setAttribute('aria-pressed',String(show))
    get('hint').textContent=tool==='Fill'?'Tap inside a shape you closed with your pencil. Gaps let the color spill out!':show?'Trace the dots or switch off the guide. Only your marks will come to life.':'Draw any animal you can imagine. Give it a name, then pick a home.'
    root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>{b.classList.toggle('on',b.dataset.tool===tool);b.setAttribute('aria-pressed',String(b.dataset.tool===tool))})
    root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b,i)=>{b.classList.toggle('on',colors[i][1]===color);b.setAttribute('aria-pressed',String(colors[i][1]===color))})
  }
  undo.onclick=()=>move(-1);redo.onclick=()=>move(1)
  clear.onclick=()=>{
    if(active!==-1)return
    ctx.clearRect(0,0,pad.width,pad.height)
    tool='Draw'
    controls();snapshot();persist()
  }
  function choose(next:Template,visible:boolean){
    if(!loaded)return
    if(!name.value||name.value===label(template))name.value=visible?label(next):''
    template=next;show=visible
    root.querySelector('.guide')!.outerHTML=tracing(template)
    controls();persist()
  }
  toggle.onclick=()=>{show=!show;controls();persist()}
  get('free').onclick=()=>choose(template,false)
  root.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(b=>b.onclick=()=>choose(b.dataset.template as Template,true))
  root.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool as Tool;controls()})
  root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b,i)=>b.onclick=()=>{color=colors[i][1];if(tool==='Erase')tool='Draw';controls()})
  const mix=get<HTMLInputElement>('mix')
  mix.oninput=()=>{color=mix.value;if(tool==='Erase')tool='Draw';controls()}
  name.oninput=persist
  ready.onclick=()=>{if(ink){persist();finish(name.value.trim(),ink)}}
  function xy(e:PointerEvent){
    const bounds=pad.getBoundingClientRect()
    return [Math.min(899,Math.max(0,Math.floor((e.clientX-bounds.left)*900/bounds.width))),Math.min(449,Math.max(0,Math.floor((e.clientY-bounds.top)*450/bounds.height)))]
  }
  function stroke(e:PointerEvent){
    const [x,y]=xy(e)
    ctx.globalCompositeOperation=tool==='Erase'?'destination-out':'source-over'
    ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=+size.value;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(last[0],last[1]);ctx.lineTo(x,y);ctx.stroke()
    if(last[0]===x && last[1]===y){ctx.beginPath();ctx.arc(x,y,ctx.lineWidth/2,0,Math.PI*2);ctx.fill()}
    last=[x,y]
  }
  pad.onpointerdown=e=>{
    if(active!==-1||!loaded||e.button!==0)return
    e.preventDefault()
    last=xy(e)
    if(tool==='Fill'){fill(ctx,last[0],last[1],color);snapshot();persist();return}
    active=e.pointerId;pad.setPointerCapture(active);stroke(e)
  }
  pad.onpointermove=e=>{if(active===e.pointerId)stroke(e)}
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=(e:PointerEvent)=>{
    if(active!==e.pointerId)return
    active=-1;snapshot();persist()
  }
  controls()
  if(draft){
    const image=new Image()
    image.onload=()=>{ctx.drawImage(image,0,0,900,450);loaded=true;snapshot()}
    image.onerror=()=>{loaded=true;snapshot()}
    image.src=draft.art
  } else snapshot()
}
