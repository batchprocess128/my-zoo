import type {Habitat} from './zoo'

// Christmas artwork for the painted map. Every shape here is original.
// `paint` in src/map.ts lends its brushes, so both editions share one hand-drawn style.
export interface Brushes{
  c:CanvasRenderingContext2D
  rnd:()=>number
  at:(x:number,y:number,s:number,draw:()=>void)=>void
  path:(d:string,col:string,line?:string,w?:number)=>void
  oval:(x:number,y:number,w:number,h:number,col:string,rot?:number)=>void
  box:(x:number,y:number,w:number,h:number,r:number,col:string,edge?:string,b?:number)=>void
  leaves:(x:number,y:number,s:number,alt?:number)=>void
}
// Anything that shines after dark reports its place on the map. src/holiday.ts paints the glow there.
// Bulbs 0 and 1 blink in turn. Bulb 2 glows steadily, and so do the larger lamps at -1.
export interface Lamp{x:number;y:number;size:number;color:string;pool:number;blink:number}
export interface Shine{lamps:Lamp[];auroras:{x:number;y:number}[]}

const red='#e2383f',wine='#8f1d2c',gold='#ffc93d',snow='#ffffff',frost='#cfe3f2',shade='#5b7fa82e'
const bulbs=['#ff5148','#ffd23f','#45cf6d','#46b8ff','#ff86cf']
const warm='#ffd27a'

export function festive({c,rnd,at,path,oval,box,leaves}:Brushes){
  const lamps:Lamp[]=[],auroras:Shine['auroras']=[]
  // Convert the brush's current position to 1200 x 700 map coordinates.
  function place(x:number,y:number){
    const m=c.getTransform()
    return {x:(m.a*x+m.c*y+m.e)/2,y:(m.b*x+m.d*y+m.f)/2,scale:Math.hypot(m.a,m.b)/2}
  }
  function lamp(x:number,y:number,size:number,color:string,pool:number,blink=-1){
    const p=place(x,y)
    lamps.push({x:p.x,y:p.y,size:size*p.scale,color,pool:pool*p.scale,blink})
  }
  let count=0
  function bulb(x:number,y:number,r=3,color=bulbs[count%bulbs.length]){
    count++
    oval(x,y,r+1,r+1.3,'#5a2f2a')
    oval(x,y,r,r+.4,color)
    oval(x-r*.3,y-r*.35,r*.34,r*.34,'#fffc')
    lamp(x,y,r,color,15,count%3)
  }
  function bauble(x:number,y:number,r:number,color:string){
    box(x-r*.35,y-r*1.45,r*.7,r*.7,1,'#d99a2b')
    oval(x,y,r+.9,r+.9,'#5a2f2a')
    oval(x,y,r,r,color)
    oval(x-r*.34,y-r*.36,r*.3,r*.24,'#ffffffd0',-.6)
  }
  function star(x:number,y:number,r:number,shine=true){
    const points=Array.from({length:10},(_,i)=>{
      const a=i*Math.PI/5,d=i%2?r*.5:r
      return (x+Math.sin(a)*d).toFixed(1)+' '+(y-Math.cos(a)*d).toFixed(1)
    })
    path('M'+points.join('L')+'Z',gold,'#a8651a',Math.max(1.4,r*.16))
    path('M'+x+' '+(y-r*.62)+'L'+(x-r*.2)+' '+(y-r*.12)+'L'+(x-r*.55)+' '+(y-r*.1),'','#fff6c4',r*.14)
    if(shine)lamp(x,y,r*.75,'#ffe58a',r*4.6)
  }
  function bow(x:number,y:number,s:number,color=red,edge=wine){at(x,y,s,()=>{
    path('M-1 1L-7 15 -2 12 1 16 2 2ZM1 1L8 14 3 12 0 15Z',color,edge,1.6)
    path('M0 0Q-13 -12 -15 -2T0 1Q13 -12 15 -2T0 1Z',color,edge,1.8)
    path('M-11 -3Q-7 -5 -4 -2M11 -3Q7 -5 4 -2','','#ffffff8c',1.5)
    oval(0,0,3.4,3.6,edge);oval(-.4,-.5,2.4,2.5,color)
  })}
  function holly(x:number,y:number,s:number){at(x,y,s,()=>{
    for(const flip of [-1,1])at(0,0,1,()=>{
      c.scale(flip,1)
      path('M1 0Q4 -7 8 -5 10 -10 14 -8 17 -11 21 -9 19 -5 21 -2 16 -1 14 3 10 0 7 4 4 1 1 0Z','#2f8f4c','#1c5939',1.5)
      path('M3 -1L17 -7','','#8fd07a',1.2)
    })
    for(const [a,b] of [[-3,1],[3,2],[0,-3]]){oval(a,b,3.4,3.4,wine);oval(a-.4,b-.5,2.5,2.5,red);oval(a-1,b-1.3,.8,.8,'#fff')}
  })}
  function present(x:number,y:number,s:number,color:string,ribbon:string,tall=1){at(x,y,s,()=>{
    const h=22*tall
    oval(3,1,19,5,shade)
    box(-14,-h,28,h,2,color,'#5a2f2a',2)
    box(-13,-h+5,26,3,0,'#0000001c')
    box(-3.4,-h,6.8,h,0,ribbon)
    box(-16,-h-6,32,8,2.5,color,'#5a2f2a',2)
    box(-3.6,-h-5,7.2,6,0,ribbon)
    path('M-10 '+(-h+10)+'v'+(h-14)+'','','#ffffff66',2.4)
    bow(0,-h-7,.62,ribbon,'#5a2f2a')
  })}
  function candyCane(x:number,y:number,s:number,flip=1){at(x,y,s,()=>{
    const d='M0 0V-32Q0 -47 12 -47T24 -34'
    c.scale(flip,1)
    oval(3,1,11,3.4,shade)
    path(d,'','#7d2430',11.5);path(d,'','#fffdf6',8)
    c.lineCap='butt';c.setLineDash([5,7]);path(d,'',red,8);c.setLineDash([]);c.lineCap='round'
    path('M-2 -4V-32Q-2 -44 8 -48','','#ffffff8f',1.6)
  })}
  // The curved hem and soft drifts are shared by plain firs and decorated trees.
  const hem=(w:number,h:number)=>`M${-w} 0Q${-w*.45} ${-h*.35} 0 ${-h}Q${w*.45} ${-h*.35} ${w} 0Q${w*.78} ${h*.24} ${w*.5} ${h*.07}Q${w*.25} ${h*.28} 0 ${h*.1}Q${-w*.25} ${h*.28} ${-w*.5} ${h*.07}Q${-w*.78} ${h*.24} ${-w} 0Z`
  const drift=(w:number,h:number)=>`M0 ${-h}Q${w*.3} ${-h*.5} ${w*.68} ${-h*.23}q${-w*.15} ${h*.24} ${-w*.32} ${h*.01}q${-w*.16} ${h*.3} ${-w*.36} 0q${-w*.17} ${h*.27} ${-w*.34} ${-h*.02}q${-w*.16} ${h*.2} ${-w*.34} ${h*.01}Q${-w*.3} ${-h*.5} 0 ${-h}Z`
  function fir(x:number,y:number,s:number,alt=0){at(x,y,s,()=>{
    const greens=[['#14594f','#1f7a62','#2f9670'],['#1d5b3a','#2c7d4a','#47a05a'],['#1c4f63','#2a6f80','#3f8f98']][alt%3]
    oval(6,1,37,9,shade);oval(0,0,20,6,'#ffffffc9')
    box(-5,-14,10,16,3,'#80502f','#4c3325',2)
    for(const [i,w,h,top] of [[0,37,42,-11],[1,30,37,-35],[2,21,32,-58]])at(0,top,1,()=>{
      path(hem(w,h),greens[i],'#123f3c',2.6)
      path(drift(w,h),snow,'#a9c9de',1.6)
      path(`M${-w*.42} ${-h*.24}Q${-w*.2} ${-h*.5} ${-w*.06} ${-h*.72}`,'',frost,2)
    })
  })}
  function christmasTree(x:number,y:number,s:number,theme=0){at(x,y,s,()=>{
    const [orbs,beads]=[
      [[red,gold,'#4ab5e8','#f0f6ff'],'#ffd96b'],
      [['#fff3cf',gold,'#e8eef8'],'#fff7de'],
      [['#a86be0','#ff7fb5','#58c8d8',gold],'#ffe9f4']
    ][theme%3] as [string[],string]
    oval(8,2,64,15,shade);oval(0,2,50,12,'#ffffffd9')
    box(-9,-20,18,22,3,'#80502f','#4c3325',2.4)
    path('M-17 -6H17L13 9H-13Z',red,wine,2.4);box(-19,-10,38,7,3,'#ff6a5f',wine,2)
    let n=0
    for(const [i,w,h,top] of [[0,57,54,-15],[1,47,48,-45],[2,36,42,-74],[3,24,35,-101]])at(0,top,1,()=>{
      path(hem(w,h),['#17623f','#1c7449','#238653','#2f9a5f'][i],'#0f4a36',3)
      path(`M${-w*.86} ${-h*.05}Q${-w*.42} ${-h*.32} ${-w*.1} ${-h*.72}`,'','#6cc27a66',4)
      // Bead garland, then lights, then ornaments along the hem.
      const swag=`M${-w*.6} ${-h*.29}Q${-w*.05} ${h*.12} ${w*.52} ${-h*.38}`
      path(swag,'','#7a4a1a80',4.6)
      c.setLineDash([.1,5.4]);path(swag,'',beads,4);c.setLineDash([])
      for(const t of i<3?[.12,.38,.64,.9]:[.25,.78]){
        const u=1-t
        bulb(u*u*-w*.6+2*u*t*-w*.05+t*t*w*.52,u*u*-h*.29+2*u*t*h*.12+t*t*-h*.38+5.5,2.7,theme===1?warm:undefined)
      }
      for(const t of i<3?[-.76,-.27,.26,.77]:[-.5,.5])bauble(w*t,h*.06+3,i<2?5.2:4.3,orbs[n++%orbs.length])
      for(const side of [-1,1])oval(side*w*.93,-1,w*.1,2.8,snow)
    })
    star(0,-143,16)
    lamp(0,-62,1,warm,104)
  })}
  function snowman(x:number,y:number,s:number,look=0){at(x,y,s,()=>{
    const sand=look===2
    const [body,edge,dim]=sand?['#f3cf8b','#b98242','#dfae63']:[snow,'#8fb1ca',frost]
    oval(6,2,30,8,shade)
    path('M-17 -36L-34 -49M-30 -46L-37 -44M-30 -46L-31 -54M17 -36L35 -45M31 -43L38 -40M31 -43L34 -51','','#6d4429',3.4)
    for(const [cy,r] of [[-15,20],[-43,15]]){
      oval(0,cy,r+1.4,r*.94+1.4,edge);oval(0,cy,r,r*.94,body);oval(r*.3,cy+r*.34,r*.6,r*.46,dim)
      oval(-r*.3,cy-r*.2,r*.55,r*.55,body)
    }
    for(const cy of [-22,-13])oval(0,cy,2.3,2.3,'#3b3b46')
    oval(0,-66,14.4,13.7,edge);oval(0,-66,13,12.3,body);oval(4,-61,7,5,dim);oval(-3,-68,8,8,body)
    if(sand){
      box(-11,-71,9,6.5,3,'#26334a');box(2,-71,9,6.5,3,'#26334a');path('M-3 -69H3','','#26334a',2)
    }else{oval(-5,-69,1.9,2.3,'#2b2b36');oval(5,-69,1.9,2.3,'#2b2b36')}
    path('M-1 -66L13 -62 -1 -61Z','#ff9a3d','#b85a19',1.4)
    path('M-6 -58Q0 -53 6 -58','','#3b3b46',1.8)
    const scarf=['#e2383f','#2f9a5f','#33b3bf','#7a55c7'][look%4]
    path('M-13 -56Q0 -47 13 -56L14 -50Q0 -42 -14 -50Z',scarf,'#5a2f2a',1.8)
    path('M7 -50L14 -32 8 -31 3 -48Z',scarf,'#5a2f2a',1.8);path('M8 -44l5 -2M10 -38l5 -2','','#ffffffa6',1.8)
    if(look%2){
      path('M-13 -73Q-13 -89 0 -89T13 -73Z',look===1?red:'#ffb347','#5a2f2a',2)
      box(-15,-77,30,7,3.5,'#fff7e8','#5a2f2a',1.8);oval(0,-91,5,5,'#5a2f2a');oval(0,-91,3.8,3.8,'#fff7e8')
    }else{
      box(-10,-95,20,19,2,sand?'#ffe29a':'#33384c','#23232f',2);box(-17,-79,34,5.5,2.5,sand?'#ffe29a':'#33384c','#23232f',2)
      box(-10,-84,20,5,0,red);if(!sand)oval(0,-96,9,2.6,snow)
    }
  })}
  function wreath(x:number,y:number,s:number){at(x,y,s,()=>{
    c.beginPath();c.arc(0,0,11,0,Math.PI*2);c.lineWidth=9.5;c.strokeStyle='#1c5939';c.stroke()
    c.lineWidth=6.5;c.strokeStyle='#2f9a5f';c.stroke()
    for(let i=0;i<14;i++){const a=i*Math.PI/7;oval(Math.sin(a)*(i%2?13.4:9),Math.cos(a)*(i%2?13.4:9),3.4,1.8,i%2?'#6cc27a':'#1f7a4c',-a)}
    for(let i=0;i<5;i++){const a=.62+i*1.257;bauble(Math.sin(a)*11,Math.cos(a)*11,2,i%2?gold:red)}
    lamp(0,0,1,warm,26)
    bow(0,11,.72)
  })}
  function lamppost(x:number,y:number,s:number){at(x,y,s,()=>{
    oval(4,1,15,4.6,shade);oval(0,0,12,4,snow)
    box(-3,-58,6,58,2,'#33514f','#1d3331',2);box(-6,-8,12,8,3,'#33514f','#1d3331',2)
    path('M-9 -60L-7 -80H7L9 -60Z','#ffe7a3','#1d3331',2.6);path('M0 -79V-61','','#1d3331',1.6)
    path('M-11 -80L0 -91 11 -80Z','#33514f','#1d3331',2.4);path('M-11 -82Q-6 -92 0 -92T11 -82Q5 -79 0 -82T-11 -82Z',snow)
    holly(0,-54,.62);bow(0,-49,.6)
    lamp(0,-70,7,warm,96)
  })}
  // Soft snow resting on round foliage drawn by `leaves`.
  function cap(s=1){at(0,0,s,()=>{
    path('M-34 -13Q-36 -25 -25 -27Q-21 -41 -10 -38Q4 -51 17 -38Q32 -37 31 -24Q39 -19 32 -11Q24 -20 17 -13Q9 -23 0 -14Q-8 -23 -17 -12Q-24 -19 -34 -13Z',snow,'#b4d0e2',1.6)
    path('M-22 -23Q-17 -34 -8 -33M6 -39Q14 -40 18 -34','',frost,2.4)
  })}
  // The park outside the enclosures. These stand in for the summer plants in src/map.ts.
  function tree(x:number,y:number,s:number,alt=0){
    if(rnd()>.26)return fir(x,y,s*1.04,alt)
    at(x,y,s,()=>{
      oval(8,1,38,10,shade)
      path('M-12 2Q-5 -11 -10 -23L-22 -38 -15 -43 -5 -32 -6 -61 8 -61 6 -34 20 -45 22 -37 8 -21Q6 -9 14 1Z','#8f5b3a','#57402c',2.5)
      leaves(0,-47,1,2);at(0,-47,1,()=>cap())
    })
  }
  function bush(x:number,y:number,s:number){
    oval(x+3,y,s*27,s*7,shade);leaves(x,y-7*s,.55*s,2)
    at(x,y-7*s,.55*s,()=>{
      cap()
      for(const [a,b] of [[-20,2],[-6,5],[9,2],[22,-1],[2,-6]]){oval(a,b,4.6,4.6,wine);oval(a-.6,b-.8,3.4,3.4,red)}
    })
  }
  function flowers(x:number,y:number,s=1){
    const pick=rnd()
    if(pick>.45)holly(x,y,s*.9)
    else at(x,y,s,()=>{
      oval(0,1,11,3,shade)
      for(const [a,b,r] of [[-5,-3,5.5],[5,-2,6.5],[0,-7,5]])oval(a,b,r,r*.8,snow)
      oval(3,-1,5,2,frost)
    })
  }
  function tuft(x:number,y:number,s=1){
    if(rnd()>.4)at(x,y,s,()=>path('M-8 0l-4 -8q5 1 8 5l0 -8q4 1 5 8l7 -6 -3 9Z','#7fb0b4a8'))
    else at(x,y,s*1.3,()=>path('M0 -6L1.4 -1.4 6 0 1.4 1.4 0 6 -1.4 1.4 -6 0 -1.4 -1.4Z','#ffffff'))
  }
  function ground(){
    c.fillStyle='#e6f1f7';c.fillRect(0,0,1200,700)
    for(let i=0;i<46;i++)oval(rnd()*1200,rnd()*700,60+rnd()*120,14+rnd()*30,i%2?'#ffffff8f':'#c4d9ea5e')
    for(let i=0;i<900;i++)oval(rnd()*1200,rnd()*700,2+rnd()*13,1+rnd()*3.6,i%2?'#ffffffc0':'#b9d2e64a')
  }
  function ice(river:string){
    for(const [col,w] of [['#a9c6da',128],['#ffffff',118],['#7dbfdc',96],['#a9e0f1',84]] as const)path(river,'',col,w)
    for(let j=0;j<54;j++){
      const y=rnd()*700,x=1134+Math.sin((y-228)/87)*34+rnd()*46-23
      oval(x,y,5+rnd()*13,1.5,'#ffffffb5')
      if(j%6===0)path(`M${x-13} ${y}l11 -8 14 3 5 9 -14 7 -13 -3Z`,'#f4fbff','#8cc4dd',2)
    }
  }
  // Snow and decorations along an enclosure's rails. Each of the four homes wears its own set.
  function rail(posts:number[][],top:boolean,style:number){
    const cord=(sag:number,lift=26)=>posts.slice(1).map(([x,y],i)=>{
      const [a,b]=posts[i]
      return (i?'':`M${a} ${b-lift}`)+`Q${(a+x)/2} ${(b+y)/2-lift+sag} ${x} ${y-lift}`
    }).join('')
    const mid=(i:number,sag:number,lift=26)=>[(posts[i][0]+posts[i+1][0])/2,(posts[i][1]+posts[i+1][1])/2-lift+sag/2]
    posts.slice(1).forEach(([x,y],i)=>{
      const [a,b]=posts[i]
      path(`M${a+(x-a)*.16} ${b+(y-b)*.16-28}L${a+(x-a)*.84} ${b+(y-b)*.84-28}`,'','#a9c9de',7.4)
      path(`M${a+(x-a)*.16} ${b+(y-b)*.16-29}L${a+(x-a)*.84} ${b+(y-b)*.84-29}`,'',snow,5.6)
    })
    const evergreen=style%2===0
    if(evergreen){
      const d=cord(15)
      path(d,'','#144a35',9);path(d,'','#2a8250',6.4)
      c.setLineDash([2,5]);path(d,'','#74c983',5.4);c.setLineDash([])
      for(let i=0;i<posts.length-1;i++){
        const [x,y]=mid(i,15)
        if(style===0)bulb(x,y+2,2.7,i%2?warm:red)
        else{
          const [a,b]=posts[i],[p,q]=posts[i+1]
          bulb(a*.72+x*.28,b*.72+(y+18)*.28-22,2.5,warm);bulb(p*.72+x*.28,q*.72+(y+18)*.28-22,2.5,warm)
          bauble(x,y+5,4.8,[red,gold,'#4ab5e8'][i%3])
        }
      }
    }else{
      const d=cord(17,24)
      path(d,'','#24483b',2.6)
      for(let i=0;i<posts.length-1;i++){
        const [a,b]=posts[i],[x,y]=posts[i+1]
        for(const t of [.22,.5,.78]){
          const u=1-t
          bulb(u*u*a+2*u*t*(a+x)/2+t*t*x,u*u*(b-24)+2*u*t*((b+y)/2-7)+t*t*(y-24)+3,2.9,style===3?(i+t>4?warm:undefined):undefined)
        }
      }
    }
    for(const [i,[x,y]] of posts.entries()){
      oval(x,y-33.5,9.4,5,'#a9c9de');oval(x,y-35,8.6,4.8,snow)
      if(i===0||i===posts.length-1)continue
      if(evergreen&&(top?i%2===1:i===2||i===7))bow(x,y-22,.74,style===0?red:gold,style===0?wine:'#9a6414')
      if(!evergreen&&top&&i%3===1)holly(x,y-25,.76)
    }
    if(top&&style%4===2)wreath(0,-140,.98)
  }
  // Each habitat keeps its colors and plants. The decorations suit the place.
  function dress(kind:Habitat){
    switch(kind){
      case 'Lagoon':
        for(let i=0;i<5;i++)bulb(-136+Math.sin(i*2.1)*4+i*.6,-36-i*10,2.7)
        snowman(126,60,.6,2);present(101,73,.5,'#35b6c4','#fff3cf')
        break
      case 'Meadow':
        christmasTree(66,-38,.5);present(40,-32,.5,'#4ab5e8','#fff');present(95,-31,.54,red,gold)
        break
      case 'Desert':
        // A winter hat on the tall cactus and lights along its arms.
        at(112,-19,1,()=>{
          path('M-10 -79Q-7 -101 13 -98L19 -90 9 -89Q11 -84 10 -78Z',red,wine,2);box(-12,-83,24,7,3.5,'#fff7e8','#5a2f2a',1.6);oval(19,-89,4,4,'#fff7e8')
          for(const [x,y] of [[-4,-12],[5,-24],[-4,-36],[4,-52],[-5,-64],[-23,-46],[22,-60]])bulb(x,y,2.6)
        })
        star(-118,-13,11);present(-94,64,.5,'#7a55c7',gold)
        break
      case 'Swamp':
        for(let i=0;i<6;i++)bulb(-150+12*i+3,-52+(i%3)*9,2.7,i%2?warm:'#45cf6d')
        present(118,66,.5,'#2f9a5f',red)
        break
      case 'Jungle':{
        const vine='M-114 -89Q-52 -12 0 -84Q60 -25 122 -96'
        path(vine,'','#1c5939',7);path(vine,'','#4fb062',3.6)
        for(const [x,y] of [[-90,-67],[-64,-55],[-36,-59],[-12,-73],[22,-72],[50,-63],[78,-66],[102,-80]])bulb(x,y+5,3)
        bauble(-50,-46,5.5,red);bauble(63,-54,5.5,gold);present(-88,63,.52,red,'#8be08a')
        break
      }
      case 'Forest':
        for(const [x,y,s] of [[-88,-42,.95],[131,13,1.12],[94,-48,.84]])at(x,y,s,()=>{
          for(const [a,b] of [[-20,-22],[2,-17],[22,-24],[-13,-45],[11,-43],[-5,-66],[6,-80]])bulb(a,b,2.6)
          star(0,-122,10)
        })
        snowman(-46,-46,.55,1)
        break
      case 'Savanna':
        for(const [x,y] of [[-131,-46],[-112,-41],[-93,-42],[-72,-47],[97,-61],[114,-59],[131,-62]])bulb(x,y,3)
        bauble(-122,-35,4.6,red);bauble(-83,-36,4.6,gold);star(-101,-77,11);present(-76,4,.5,'#ff9a3d','#fff3cf')
        break
      case 'Mountains':
        // A tiny chalet with bright windows.
        at(12,-58,.92,()=>{
          oval(3,2,30,7,shade);box(-23,-26,46,28,2,'#a4623a','#5c3423',2.4)
          path('M-31 -24L0 -50 31 -24Z','#7c4429','#5c3423',2.4);path('M-33 -23Q-20 -36 0 -53 20 -36 33 -23 26 -16 20 -24 12 -17 5 -27 -3 -20 -10 -26 -18 -17 -23 -24 -28 -17 -33 -23Z',snow,'#a9c9de',1.6)
          box(-16,-17,11,10,2,'#ffe28a','#5c3423',2);box(6,-17,10,19,2,'#7c4429','#5c3423',2);path('M-10.500 -17V-7M-16 -12H-5','','#5c3423',1.4)
          box(12,-52,7,14,1,'#8d8f9b','#5c3423',1.6);oval(15.500,-53,5,2.4,snow)
          lamp(-10.500,-12,5,warm,48);wreath(11,-10,.3)
        })
        fir(-66,-20,.55,1);fir(62,-40,.5,2)
        break
      case 'Prairie':
        at(-118,58,1,()=>{
          oval(4,1,27,6,shade);box(-23,-26,46,26,8,'#eebf58','#96692a',2.4)
          path('M-18 -19H17M-19 -8H18M-10 -14H8','','#c08d35',2);box(-4,-26,8,26,0,red);bow(0,-27,.95)
        })
        for(const [x,y] of [[-96,-55],[-70,-66],[-40,-69],[40,-69],[72,-66],[98,-55]])bulb(x,y,2.8)
        break
      case 'Taiga':
        auroras.push({...place(0,-58)})
        christmasTree(-20,-50,.5,1);present(15,-46,.44,'#4ab5e8','#fff');cardinal(76,38,.8);cardinal(-92,46,.7,-1)
        lamppost(-84,71,.62)
        break
      case 'Tundra':
        auroras.push({...place(0,-58)})
        snowman(76,-38,.72,3);fir(38,-50,.66,2);fir(112,-28,.5,0);lamppost(-138,68,.72);cardinal(-46,66,.75)
        break
      case 'Arctic':
        auroras.push({...place(0,-58)})
        igloo(48,-46,.96)
        star(-124,-84,9);for(const [x,y] of [[-104,-70],[-66,-103],[112,-52],[139,-34]])bulb(x,y,2.8,x<0?'#8fe3ff':'#d7b6ff')
        break
      case 'Coral Reef':
        for(const [x,y] of [[122,-72],[99,-44],[141,-52],[-125,-44],[-150,-10],[-103,-12],[98,14],[-81,-82]])bulb(x,y,3)
        star(-28,74,11)
        break
    }
  }
  function cardinal(x:number,y:number,s:number,flip=1){at(x,y,s,()=>{
    c.scale(flip,1)
    oval(2,1,12,3,shade)
    path('M-20 -4L-8 -12Q-8 -22 2 -25L4 -33 9 -26Q17 -22 13 -13Q11 -2 -2 -1 -9 -1 -11 -5Z','#dc3238',wine,2)
    path('M-9 -7Q-1 -15 6 -9 1 -3 -9 -7Z','#b11f2e');path('M12 -20L20 -17 12 -14Z','#ffb03a','#8a4f16',1.4)
    path('M7 -23Q14 -22 12 -14 7 -15 7 -23Z','#3a2230');oval(9,-21,1.4,1.4,'#fff')
    path('M-1 -1V4M4 -2V4','','#8a4f16',1.6)
  })}
  function igloo(x:number,y:number,s:number){at(x,y,s,()=>{
    oval(5,2,50,10,shade)
    path('M-43 1Q-44 -43 0 -43T43 1Q0 9 -43 1Z','#e4f4fd','#6fa9cb',2.8)
    path('M-40 -14Q0 -7 40 -14M-32 -28Q0 -22 32 -28M-24 -13L-26 0M-6 -11V-24M10 -11V-24M26 -13L29 0M-16 -26L-13 -40M17 -26L13 -40M-32 -16L-25 -27M33 -16L26 -27','','#a4cde4',2)
    path('M-16 4V-10Q-16 -25 0 -25T16 -10V4Z','#c9e6f5','#6fa9cb',2.6);path('M-10 5V-8Q-10 -18 0 -18T10 -8V5Z','#ffcf6e','#5b7f9b',2)
    path('M-34 -29Q-20 -49 2 -46 24 -47 33 -30 24 -35 18 -30 10 -38 2 -32 -8 -38 -15 -30 -25 -36 -34 -29Z',snow)
    lamp(0,-6,7,warm,66);wreath(0,-33,.5)
  })}
  // The two spare lakes on the last page freeze over for skating.
  function rink(index:number){
    path('M-160 -20C-140 -120 42 -74 105 -67S175 82 44 79S-182 79 -160 -20','#a9c9de','#ffffff',16)
    path('M-160 -20C-140 -120 42 -74 105 -67S175 82 44 79S-182 79 -160 -20','#bfe9f7','#8cc4dd',4)
    path('M-108 -30Q-20 -74 62 -28T96 34Q20 70 -52 28T-108 -30M-62 -8Q-6 -46 44 2T-24 32 -62 -8M-120 22q28 26 62 22M82 -44q24 10 28 30','','#ffffffd0',3.2)
    path('M-92 -4Q-34 -52 34 -20M14 44q40 6 66 -22','','#86c3dc9c',2)
    fir(-134,-8,1.04,index);fir(-98,-52,.86,index+1);bush(134,46,1.25)
    if(index===3)fir(68,128,1.36,1)
    if(index%2){christmasTree(112,-22,.62,2);present(84,-20,.6,gold,red)}
    else{snowman(118,-4,1.02,0);snowman(76,-22,.72,1);snowman(148,38,.56,3);lamp(106,-34,1,warm,96)}
    lamppost(-150,64,.86);candyCane(-112,73,.8);candyCane(-86,73,.8,-1)
  }
  // Snow on the ticket hut, with a wreath, candy canes and a warm doorway.
  function trimHut(){
    path('M-88 -57L-57 -103H56L88 -57Q81 -49 74 -58 66 -47 57 -59 47 -46 38 -60 27 -48 18 -61 8 -50 -2 -61 -12 -48 -22 -60 -32 -47 -42 -59 -52 -47 -60 -58 -69 -48 -76 -57 -83 -50 -88 -57Z','#ffffffee','#a9c9de',2)
    path('M-60 -72Q-44 -92 -18 -94M38 -92Q58 -84 66 -70','',frost,4)
    for(let j=-3.5;j<=3.5;j++)bulb(j*21,-43+(Math.abs(j)%1?0:1),3.1)
  }
  function trimSign(){
    path('M-48 -108Q-40 -118 -24 -115 -8 -122 8 -115 26 -121 40 -114 50 -112 47 -105 38 -100 30 -106 20 -98 10 -106 0 -100 -10 -106 -22 -98 -30 -105 -40 -99 -48 -108Z',snow,'#a9c9de',1.8)
    box(-15,-31,30,45,5,'#ffbf5b');box(-15,-31,30,45,5,'#00000000','#5a2f2a',2);path('M0 -31V14M-15 -9H15','','#8a4f2a',2)
    lamp(0,-8,13,warm,112)
    wreath(0,-34,.92)
    candyCane(-31,14,.92);candyCane(31,14,.92,-1)
    holly(-46,-6,1.1);holly(46,-6,1.1)
  }
  // Snow on the bridge rails, painted inside the bridge's own tilted space.
  function trimBridge(){
    for(const y of [-35,35])path(`M-80 ${y-8}H80`,'',snow,6)
    for(const x of [-70,-20,35,73])for(const y of [-35,35]){oval(x,y-17,7.4,4.4,snow)}
    for(const [x,y,w] of [[-58,-12,15],[-26,2,12],[8,-9,17],[44,6,14],[-44,17,11],[22,20,12]]){oval(x,y+1.5,w,4.6,'#a9c9de');oval(x,y,w,4.4,snow)}
    for(let i=0;i<8;i++)bulb(-66+i*19,33+(i%2)*3,3)
  }
  // Paw prints lead across the open snow.
  function tracks(points:number[][]){
    points.forEach(([x,y],i)=>at(x+(i%2?5:-5),y,.8,()=>{
      oval(0,1,4,3.2,'#9fbfd6');for(const a of [-4.4,-1.5,1.5,4.4])oval(a,-4+Math.abs(a)*.42,1.5,1.9,'#9fbfd6')
    }))
  }
  function deer(x:number,y:number,s:number,flip=1){at(x,y,s,()=>{
    c.scale(flip,1);oval(2,2,30,7,shade)
    path('M-17 -20L-19 1M-9 -18L-10 2M11 -18L10 1M18 -20L19 0','','#5c3423',7);path('M-17 -20L-19 -4M-9 -18L-10 -4M11 -18L10 -4M18 -20L19 -4','','#a8703a',3.6)
    path('M-25 -34Q-24 -46 -8 -45H8Q15 -46 17 -60L31 -66Q34 -48 26 -34 25 -18 8 -17H-14Q-26 -19 -25 -34Z','#b9763f','#5c3423',2.6)
    path('M-20 -23Q-4 -15 16 -21 6 -15 -10 -17Z','#f3d9b5');path('M-25 -38Q-36 -44 -34 -32L-24 -31Z','#f3d9b5','#5c3423',2)
    for(const [a,b] of [[-14,-37],[-5,-40],[-8,-32],[3,-36]])oval(a,b,2.1,1.7,'#f3d9b5')
    path('M20 -76Q12 -84 14 -98M14 -88L5 -94M30 -78Q35 -88 45 -94M36 -87L34 -99','','#7a5230',3.8)
    path('M19 -72Q8 -80 9 -70L20 -66ZM31 -73Q42 -79 40 -69L31 -67Z','#b9763f','#5c3423',2)
    path('M15 -66Q14 -80 26 -80T39 -66Q41 -54 30 -54T15 -66Z','#b9763f','#5c3423',2.6);oval(31,-60,7,5.4,'#f3d9b5');oval(33,-62,2.8,2.2,'#3a2230')
    oval(21,-69,1.9,2.4,'#3a2230');oval(31,-70,1.9,2.4,'#3a2230')
    path('M15 -53Q24 -46 33 -53','',red,6);oval(24,-46,3.8,3.8,'#5c3423');oval(24,-46,2.8,2.8,gold)
    for(const [a,b] of [[14,-98],[5,-94],[13,-87],[45,-94],[34,-99],[36,-86]])bulb(a,b,2.3)
    lamp(10,-50,1,warm,62)
  })}
  function sled(x:number,y:number,s:number){at(x,y,s,()=>{
    oval(2,4,34,7,shade);path('M-30 2H24Q36 1 34 -10M-20 0V-8M14 0V-8','','#8a4f2a',3.4)
    box(-28,-13,52,6,3,'#46a5d8','#5a2f2a',2);present(-10,-12,.7,red,'#fff3cf');present(9,-12,.6,'#2f9a5f',gold)
  })}
  // The open snow between the top two homes, with a different visitor on each page.
  function visitors(page:number){
    if(page===0||page===3){deer(640,178,.95);tracks([[650,202],[646,216],[652,230]])}
    else if(page===1){sled(655,168,1);fir(672,142,.7,1);tracks([[640,190],[648,204],[641,218],[652,232]])}
    else if(page===2){christmasTree(658,190,.62,2);present(680,193,.6,'#58c8d8','#fff');tracks([[640,120],[648,106],[640,92],[649,78]])}
    else{deer(636,184,.92);deer(676,204,.5,-1)}
    fir(520,212,.86,page);tracks([[528,236],[520,248],[530,260]])
  }
  // Each page of the park gets its own village scene in the square below the hut.
  function square(){
    oval(603,590,92,52,'#c9a07c');oval(603,588,86,47,'#efd0ab')
    for(let i=0;i<14;i++){const a=i*Math.PI/7;oval(603+Math.cos(a)*72,588+Math.sin(a)*37,9,4.6,'#dcb38a')}
  }
  function scene(page:number){
    visitors(page)
    if(page===0){
      christmasTree(603,592,1.16)
      present(552,604,.98,'#4ab5e8','#fff');present(575,617,.86,red,gold);present(633,618,1,'#7a55c7','#ffd96b',1.25);present(660,602,.82,'#2f9a5f',red)
      lamppost(527,420,1);lamppost(678,420,1);snowman(518,694,.98,0)
    }else if(page===1){
      candyCane(561,600,1.9);candyCane(646,600,1.9,-1)
      for(let i=0;i<9;i++)bulb(567+i*9,538+Math.sin(i*Math.PI/8)*20,3.4)
      bow(603,518,2);lamp(603,570,1,warm,92)
      snowman(603,602,1.36,1);present(548,616,.8,gold,red);present(662,616,.86,'#4ab5e8','#fff')
      lamppost(527,420,1);lamppost(678,420,1);fir(520,694,.9,1);cardinal(690,690,1)
    }else if(page===2){
      christmasTree(603,592,1.16,1)
      present(556,606,.94,'#fff3cf',red);present(644,614,1,red,'#fff');present(613,622,.74,gold,'#2f9a5f')
      lamppost(527,420,1);lamppost(678,420,1);candyCane(520,690,1.1);candyCane(552,692,.9)
    }else if(page===3){
      sleigh(603,604,1.3);lamppost(527,420,1);lamppost(678,420,1);snowman(690,694,.94,3);fir(516,694,1,2)
    }else{
      christmasTree(603,592,1.16,2)
      present(552,606,.9,'#ff7fb5','#fff');present(655,610,.96,'#58c8d8',gold);lamppost(527,420,1);lamppost(678,420,1)
    }
  }
  function sleigh(x:number,y:number,s:number){at(x,y,s,()=>{
    oval(4,4,62,10,shade)
    present(-20,-20,.92,'#4ab5e8','#fff',1.4);present(6,-20,1,gold,red,1.1);present(-6,-28,.8,'#2f9a5f','#fff3cf',1.5)
    path('M-50 -44Q-46 -14 -30 -10H36Q56 -14 54 -36 47 -24 36 -26L-22 -27Q-36 -30 -38 -46 -46 -54 -50 -44Z',red,wine,3)
    path('M-40 -34Q-34 -20 -22 -19H36','',gold,3)
    path('M-46 4H46Q64 2 60 -14M-26 -10L-30 4M26 -10L30 4','',gold,4.6);path('M-46 4H46Q64 2 60 -14','','#a8651a80',1.4)
    for(const a of [-20,0,20])holly(a,-14,.55)
    lamp(0,-20,1,warm,74)
  })}
  // A garland across the top of the map, like the edge of a storybook page.
  function banner(){
    const tips=[0,150,300,450,600,750,900,1050,1200]
    const d='M-10 4'+tips.slice(1).map((x,i)=>`Q${(x+tips[i])/2} 38 ${x} 5`).join('')
    path(d,'','#144a35',15);path(d,'','#2a8250',11)
    c.setLineDash([3,7]);path(d,'','#74c983',9);c.setLineDash([])
    tips.slice(1).forEach((x,i)=>{
      const a=tips[i]
      for(const t of [.14,.32,.5,.68,.86]){
        const u=1-t
        const px=u*u*a+2*u*t*(a+x)/2+t*t*x,py=u*u*5+2*u*t*38+t*t*5
        if(t===.5)bauble(px,py+11,7.5,[red,gold,'#4ab5e8','#7a55c7'][i%4])
        else bulb(px,py+5,4)
      }
      if(x<1200)bow(x,9,1.3)
    })
  }
  return {shine:{lamps,auroras} as Shine,cap,tree,bush,flowers,tuft,ground,ice,rail,dress,rink,trimHut,trimSign,trimBridge,square,scene,banner,snowOnPine:()=>path('M-14 -40L0 -61 14 -40Q10 -33 5 -40 0 -32 -5 -40 -10 -33 -14 -40Z',snow,'#b4d0e2',1.6)}
}
