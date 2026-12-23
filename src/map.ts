import {centers, type Zoo, type Habitat} from './zoo'
import {festive} from './festive'

// A hand-painted map built from paths and small reusable shapes, in 1200 x 700 coordinates.
// In Christmas mode, `winter` adds snow and decorations and returns the lights that glow after dark.
export function paint(canvas:HTMLCanvasElement,z:Zoo,offset=0,preview?:Habitat,holiday=false) {
  canvas.width=2400;canvas.height=1400
  const c=canvas.getContext('2d')!
  c.scale(2,2);c.lineJoin=c.lineCap='round'
  let state=331+offset
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const at=(x:number,y:number,s:number,draw:()=>void)=>{c.save();c.translate(x,y);c.scale(s,s);draw();c.restore()}
  function path(d:string,col:string,line='',w=2){
    const p=new Path2D(d)
    if(col){c.fillStyle=col;c.fill(p)}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke(p)}
  }
  function oval(x:number,y:number,w:number,h:number,col:string,rot=0){
    c.beginPath();c.ellipse(x,y,w,h,rot,0,Math.PI*2);c.fillStyle=col;c.fill()
  }
  function box(x:number,y:number,w:number,h:number,r:number,col:string,edge='',b=2){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()
    if(edge){c.lineWidth=b;c.strokeStyle=edge;c.stroke()}
  }
  const shade='#32663845',dark='#205e44'
  function tuft(x:number,y:number,s=1){
    at(x,y,s,()=>path('M-8 0l-4 -8q5 1 8 5l0 -8q4 1 5 8l7 -6 -3 9Z','#518e3c73'))
  }
  function flowers(x:number,y:number,s=1){
    at(x,y,s,()=>{tuft(0,1,1.3)
      const col=rnd()>.55?'#fffbe3':rnd()>.42?'#ff8391':'#ffe761'
      for(const [a,b] of [[-6,-6],[2,-13],[8,-4]]) {
        for(let j=0;j<5;j++)oval(a+Math.sin(j*1.26)*2.9,b+Math.cos(j*1.26)*2.9,2.6,2.6,col)
        oval(a,b,2,2,'#f4a738')
      }
    })
  }
  function rock(x:number,y:number,s:number) {at(x,y,s,()=>{
    oval(3,2,24,7,shade)
    path('M-21 -5L-12 -19 4 -23 17 -15 22 -3 10 2 -11 1Z','#879589','#587268',2)
    path('M-20 -6L-12 -18 4 -22 15 -15 2 -8 -2 0 -12 -1Z','#b8bf9e')
    path('M-12 -18L4 -22 11 -17 -4 -13Z','#e1ddba')
  })}
  function leaves(x:number,y:number,s:number,alt=0){at(x,y,s,()=>{
    const pal=[['#19684a','#2f934c','#5bb545','#9bd849'],['#376f33','#619f37','#91c93c','#ceea62'],['#155e48','#208851','#3ba956','#7dd65b']][alt]
    const d='M-33 7Q-47 2 -40 -12Q-39 -22 -29 -25Q-24 -39 -12 -39Q2 -52 19 -39Q35 -37 34 -23Q50 -13 39 1Q33 14 19 11Q7 23 -7 14Q-24 19 -33 7Z'
    path(d,pal[0],dark,2.4)
    path('M-38 -12Q-40 -22 -27 -24Q-22 -39 -11 -37Q4 -51 18 -37Q32 -38 31 -22Q47 -13 34 -4Q27 6 16 1Q1 15 -13 3Q-31 9 -38 -12',pal[1])
    path('M-31 -16Q-35 -24 -23 -27Q-19 -39 -10 -36Q5 -48 15 -36Q30 -33 26 -24Q36 -15 23 -10Q14 -4 6 -10Q-7 1 -14 -12Q-27 -7 -31 -16',pal[2])
    oval(-13,-29,9,4,pal[3],-.55);oval(2,-35,6,3,pal[3],.1)
    oval(19,-21,3.6,2,pal[3],-.6);oval(-21,-19,3,2,pal[3])
    path('M-1 -16l4 4 6 -5M-23 -2l4 3 4 -4','',pal[0]+'88',2.6)
  })}
  const winter=holiday?festive({c,rnd,at,path,oval,box,leaves}):undefined
  // Set while painting the habitats that get a dusting of snow.
  let snowy=false
  function tree(x:number,y:number,s:number,alt=0){at(x,y,s,()=>{
    oval(10,1,40,12,shade)
    path('M-12 2Q-5 -11 -10 -23L-22 -38 -15 -43 -5 -32 -6 -61 8 -61 6 -34 20 -45 22 -37 8 -21Q6 -9 14 1Z','#a26736','#68492e',2.5)
    path('M-4 -20L-5 -4','', '#efae56',3)
    leaves(0,-47,1,alt)
    if(snowy)at(0,-47,1,()=>winter!.cap())
  })}
  function bush(x:number,y:number,s:number) {oval(x,y,s*27,s*7,shade);leaves(x,y-7*s,.55*s,rnd()>.5?1:2)}
  function palm(x:number,y:number,s:number){at(x,y,s,()=>{
    oval(2,0,29,8,shade)
    path('M-7 1Q-17 -27 -3 -65L4 -63Q-3 -25 9 0Z','#bd8047','#754632',2.7)
    for(let j=0;j<4;j++)path('M-8 '+(-9-j*10)+'l10 -3','', '#865430',2)
    at(0,-59,1,()=>{
      for(const a of [-2.4,-1.7,-.94,-.16,.78,1.54,2.48]){
        c.save();c.rotate(a)
        path('M0 0Q18 -31 49 6L32 0 33 5 19 0 20 5Z','#41983e','#22633f',2)
        path('M2 -1Q22 -28 46 4Q24 -10 2 -1','#92d347')
        c.restore()
      }
      oval(-4,-1,6,5,'#a86a2d');oval(4,3,5,5,'#804425')
    })
  })}
  function water(d:string){
    path(d,'#32bdc6','#70aa53',19);path(d,'#43d3d2','#ffe09a',12);path(d,'#40cecf','#238f9c',4)
    c.save();c.clip(new Path2D(d))
    for(let j=0;j<75;j++)oval(rnd()*420-210,rnd()*210-105,6+rnd()*26,2+rnd()*7,'#149cba25')
    for(let j=0;j<36;j++)oval(rnd()*370-185,rnd()*192-96,3+rnd()*12,1.6,'#d5ffffa8')
    c.restore()
  }
  // Outside the enclosures, winter plants stand in for the summer ones.
  const park=winter??{tree,bush,flowers,tuft}
  function fence(top:boolean,style:number){
    const sign=top?-1:1
    const posts=[[-184,0],[-178,sign*54],[-145,sign*95],[-90,sign*114],[-30,sign*118],[30,sign*118],[90,sign*114],[145,sign*95],[178,sign*54],[184,0]]
    for(const off of [0,11,23]){
      const d=posts.map(([x,y],i)=>(i?'L':'M')+x+' '+(y-off)).join(' ')
      path(d,'',off?'#784326':shade,off?10:11)
      if(off){path(d,'','#d38642',6);at(0,-2,1,()=>path(d,'','#ffca73',2))}
    }
    for(const [x,y] of posts){
      oval(x+3,y+2,11,4,shade)
      box(x-7,y-32,14,34,4,'#b86a36','#714126',2.4);box(x-5,y-29,5,27,2,'#ffb85a')
      oval(x,y-31,8.4,5.2,'#74442a');oval(x,y-31,6.5,3.6,'#ffda89');oval(x,y-31,3,1.5,'#db9244')
      oval(x+2,y-20,1.9,1.9,'#74442a')
    }
    winter?.rail(posts,top,style)
  }
  function habitat(kind:Habitat|null,style=0){
    if(!kind){
      box(-170,-104,340,208,86,winter?'#ffffff9c':'#e5f78a52')
      c.setLineDash([10,10]);box(-170,-104,340,208,86,'#ffffff01',winter?'#6f9fbd9c':'#618e4088',4);c.setLineDash([])
      park.tuft(-104,32,1.1);park.tuft(64,-65);park.tuft(118,28,.8);park.flowers(-103,-38,.87);park.flowers(84,63,.84);return
    }
    const colors:Record<Habitat,string[]>={
      Meadow:['#8ec653','#b3dc65'],Lagoon:['#8ec653','#b3dc65'],Desert:['#e6a558','#ffda86'],
      Swamp:['#518955','#89bb69'],Jungle:['#278151','#6ac957'],Forest:['#669945','#a3c851'],
      Savanna:['#cb993b','#f3cd5d'],Mountains:['#787e9b','#b2bbcb'],
      Prairie:['#d6973b','#f8df83'],Taiga:['#569488','#b3dbcf'],Tundra:['#b2abd7','#ebe8ff'],
      Arctic:['#79c9eb','#eefaff'],'Coral Reef':['#199abf','#66e6ec']
    }
    box(-181,-115,362,230,102,colors[kind][0])
    box(-174,-108,348,215,96,colors[kind][1])
    for(let n=0;n<60;n++)oval(rnd()*283-140,rnd()*178-89,3+rnd()*8,2.5,'#ba8c3729')
    snowy=holiday&&['Meadow','Swamp','Forest'].includes(kind)
    fence(true,style)
    if(kind==='Lagoon'){
      water('M-142 11C-143 -39 -90 -74 -25 -73S99 -75 135 -35S136 61 63 71S-139 84 -142 11')
      for(const [x,y] of [[87,30],[109,17],[-92,-26],[-63,-33],[-95,30]]){
        oval(x,y,12,7,'#1c9382');oval(x,y-2,11,6,'#81cf51')
        path('M'+x+' '+(y-3)+'l12 -1 -2 -4Z','#40cecf')
      }
      flowers(91,33,.7)
      palm(-135,-27,.95);rock(-127,-20,.75);bush(123,-59,.7);rock(149,-31,.66)
      tuft(-127,64,1.3);flowers(-136,58,.9)
    }else if(kind==='Meadow'){
      tree(-118,-24,.94,1);tree(-77,-46,.72);bush(130,33,.9);flowers(109,48);flowers(-99,60);tuft(96,-34)
      for(let i=0;i<12;i++)flowers(-102+i*18,65+Math.sin(i)*8,.65)
    }else if(kind==='Desert'){
      path('M-145 19Q-78 -65 14 -11T146 -14Q120 86 17 39T-145 19','#eeb458')
      rock(-100,-22,1.4);rock(-128,-10,.7)
      for(const [x,y,s] of [[112,-19,1],[137,38,.6],[-117,51,.45]])at(x,y,s,()=>{
        oval(3,1,25,6,shade)
        for(const [col,w] of [['#29624b',17],['#58af59',11]] as const)
          path('M0 0V-73M0 -24Q-23 -24 -23 -39V-50M0 -43Q22 -43 22 -55V-62','',col,w)
        flowers(0,-75,.7)
      })
    }else if(kind==='Swamp'){
      path('M-150 11Q-99 -84 -10 -55T144 -13Q162 78 45 67T-150 11','#48988a','#387464',5)
      for(let i=0;i<14;i++){
        const x=rnd()*212-106,y=rnd()*83-30
        oval(x,y,17,7,'#347568');oval(x,y-3,15,6,'#98cc51')
        if(i%4===0)flowers(x,y,.65)
      }
      tree(-117,-25,1,2)
      for(let i=0;i<6;i++)path('M'+(-150+12*i)+' -76q-4 33 0 '+(38+22*rnd()),'','#49884a',5)
      for(const [x,y] of [[112,-9],[-101,65],[133,38]]){
        for(let i=-1;i<=1;i++)at(x+i*10,y,1,()=>{
          c.rotate(i*.24);path('M0 0V-49','','#46683b',4);box(-4,-56,8,19,4,'#87462b')
        })
        tuft(x,y,1.5)
      }
    }else if(kind==='Jungle'){
      for(const x of [-125,-78,75,121]){tree(x,-58,.8,2);palm(x,-6,1.13)}
      path('M-114 -89Q-52 -12 0 -84Q60 -25 122 -96','','#23633a',5)
      for(const x of [-126,116]){bush(x,49,1.5);flowers(x,53,1.16);palm(x+20,61,.58)}
    }else if(kind==='Savanna'){
      for(const x of [-125,-90,-63,82,117,139])at(x,40+rnd()*25,1.4,()=>{
        path('M-12 0l-9 -21 15 12 -3 -21 10 21 11 -22 -3 24 12 -9 -8 16Z','#c98b32')
      })
      for(const [x,y,s] of [[-102,-3,1],[114,-36,.65]])at(x,y,s,()=>{
        path('M0 0l3 -44 -38 -29M3 -44l29 -32','','#774526',10)
        c.scale(1.6,.57);leaves(0,-120,1.1,1)
      })
      rock(119,41,.95)
    }else if(kind==='Forest'){
      for(const [x,y,s] of [[-88,-42,.95],[-130,-6,1],[94,-48,.84],[131,13,1.12],[-119,58,.74]]){
        at(x,y,s,()=>{
          box(-7,-32,14,35,3,'#8c4f2a')
          for(let k=0;k<3;k++)at(0,-17-k*22,1-k*.16,()=>{
            path('M-40 0L0 -60 40 0Q0 11 -40 0Z',['#176443','#208055','#3ba360'][k],'#1c5939',3)
            if(snowy)winter!.snowOnPine()
          })
        })
      }
      for(const x of [-92,86,106]){box(x-4,46,8,16,2,'#fff4c3');oval(x,46,12,8,'#da4938');oval(x-4,44,3,2,'white')}
    }else if(kind==='Mountains'){
      for(const [x,y,s] of [[-105,4,1],[-42,-45,.61],[100,-11,.95],[139,24,.54]])at(x,y,s,()=>{
        path('M-65 0L0 -111 61 0Z','#6b7191','#4f5873',3)
        path('M-64 0L0 -110 6 0Z','#939fbd')
        path('M-29 -61L0 -111 28 -61 10 -70 1 -57 -14 -72Z','#f7fbff')
      })
      for(const x of [-122,-94,127])rock(x,51,.8)
    }else if(kind==='Prairie'){
      path('M-156 -26Q-83 -87 0 -48T157 -31Q120 19 31 -14T-156 -26','#dab04a')
      path('M-139 34Q-76 2 9 37T145 34Q110 87 2 63T-139 34','#eac454')
      // Windblown grasses and purple coneflowers.
      for(let i=0;i<42;i++){
        const x=i<28?(i%2?1:-1)*(103+rnd()*40):rnd()*185-92
        const y=i<28?rnd()*105-40:68+rnd()*10
        at(x,y,.45+.55*rnd(),()=>{
          path('M0 0Q-3 -24 14 -55M0 0Q1 -16 -8 -33M0 0Q9 -23 24 -26','','#9c7c2a',3)
          oval(15,-54,4,11,'#c47a28',.5);oval(26,-29,4,9,'#ffaf34',.9)
          if(i%3===0){
            for(let j=-2;j<=2;j++)oval(j*4-9,-32+Math.abs(j),3,7,'#ae508b',j*.53)
            oval(-9,-39,6,5,'#723c2a')
          }
        })
      }
    }else if(kind==='Taiga'){
      path('M-147 18Q-91 -12 -41 14T37 20Q94 -9 152 -8L136 47Q74 87 15 56T-133 53Z','#effdff')
      for(const [x,y,s] of [[-63,-45,.84],[47,-58,.69],[95,-33,1.04],[-114,-14,1.11],[133,17,.87],[-134,40,.7],[106,59,.6]]){
        at(x,y,s,()=>{
          box(-5,-31,10,33,3,'#6e4939')
          for(let k=0;k<3;k++)at(0,-18-k*29,1-k*.18,()=>{
            path('M-35 1L0 -61 35 1Q0 12 -35 1Z','#176460','#164a4b',3)
            path('M-30 -7L0 -63 30 -7 14 -13 6 -6 -9 -17 -18 -7Z','#f2fdff','#afd8e4',2)
          })
        })
      }
      for(const x of [-90,85]){bush(x,59,.82);oval(x-3,39,14,6,'#fff')}
    }else if(kind==='Tundra'){
      // Treeless snowdrifts, exposed stone and pockets of berry shrubs.
      path('M-158 -27Q-105 -94 -13 -70T148 -36Q111 -14 9 -41T-158 -27','#fff')
      path('M-143 19Q-83 -23 16 8T149 21Q126 83 27 85T-143 19','#c9c8ed')
      path('M-149 33Q-63 -1 14 29T144 26Q112 92 17 86T-149 33','#fff')
      for(const [x,y,r] of [[-113,-35,1.3],[-75,-51,.72],[119,17,1.13],[-132,32,.65]]){
        rock(x,y,r);oval(x-3,y-18*r,15*r,6*r,'#fff')
      }
      for(const [x,y] of [[-103,49],[103,-36],[75,61],[-67,69]]){
        oval(x,y,23,6,'#c4bada')
        for(let i=-2;i<=2;i++){oval(x+7*i,y-7,5,11,'#86864a',i*.6);oval(x+i*6,y-13+rnd()*6,4,4,'#c73e64')}
      }
      for(let i=0;i<26;i++)oval(rnd()*238-119,rnd()*125-70,2.7,2.7,'#fff')
    }else if(kind==='Arctic'){
      path('M-131 25Q-108 -26 -31 -37T132 2Q140 66 10 63T-131 25','#64c9ea','#aeecfb',6)
      for(const [x,y,s] of [[-124,-6,.87],[-90,-19,1.23],[124,25,1],[98,41,.66],[-108,54,.5]])at(x,y,s,()=>{
        path('M-21 -4L-14 -71 12 -82 24 -9 5 0Z','#c6f6ff','#5faaca',3)
        path('M12 -82L24 -9 5 0 1 -58Z','#8ed8f6')
        path('M-14 -71L12 -82 1 -58Z','#fff')
      })
      for(let i=0;i<28;i++)oval(rnd()*265-133,rnd()*150-75,4,3,'#fff')
    }else{
      for(let i=0;i<27;i++)oval(rnd()*270-135,rnd()*156-78,14,2,'#bafffb')
      for(const [x,y,s] of [[122,-12,1],[-125,24,1.2],[-75,65,.65],[98,54,.7],[-81,-45,.64]])at(x,y,s,()=>{
        rock(0,2,1)
        for(const [color,width] of [['#a13f65',13],[y>0?'#ff7869':'#ffad46',8]] as const)
          path('M0 0V-58M0 -20l-23 -16v-21M0 -29l19 -15v-22M-23 -43l-10 -9M19 -50l11 -7','',color,width)
        for(let j=0;j<3;j++)oval(8+j*8,-76-j*11,5-j,5-j,'#fff9')
      })
    }
    snowy=false
    winter?.dress(kind)
    fence(false,style)
  }
  function hut(){at(600,356,1,()=>{
    oval(4,11,93,24,'#94623455')
    box(-62,-72,124,87,6,'#ffd082','#773f29',4)
    for(const x of [-56,-34,34,56])box(x-4,-65,8,79,2,'#b86c36','#814427')
    box(-25,-40,50,55,8,'#784435','#632e26',3)
    box(-18,-35,36,50,6,'#433a2d')
    path('M-86 -57L-56 -101H55L86 -57Z','#f56342','#893f2b',4)
    for(let j=-3;j<=3;j+=2) path('M'+(j*14-7)+' -100l14 0L'+(j*21+10)+' -57h-20Z','#fff1b7')
    for(let j=-3.5;j<=3.5;j++)box(j*21-10.5,-60,21,16,7,j%2===.5||j%2===-1.5?'#fff1bb':'#e64e39','#993f2c',1.6)
    winter?.trimHut()
    box(-46,-104,92,41,12,'#8e472d','#643723',3);box(-46,-109,92,41,12,'#ffce6b','#753d24',3)
    path('M-32 -97h15l-15 18h15','','#663a22',5)
    for(const a of [0,23]){oval(a,-88,10,12,'#663a22');oval(a,-88,4.6,6.7,'#ffce6b')}
    path('M0 -111v-40','', '#744927',5)
    path('M2 -150q18 -7 41 4l-11 6 6 13q-22 -8 -36 -3Z','#ff6351','#97392a',2.5)
    box(-32,12,64,8,3,'#f3bd6e','#86522a')
    for(const x of [-46,46]){box(x-10,-11,20,25,5,'#d47842','#994827');park.flowers(x,0,1.3)}
    park.bush(-73,7,.86);park.bush(72,10,.92)
    winter?.trimSign()
  })}
  if(preview){
    canvas.width=400;canvas.height=300
    c.lineJoin=c.lineCap='round'
    at(200,164,1,()=>habitat(preview))
    return
  }
  if(winter)winter.ground()
  else{c.fillStyle=offset===8?'#a1d998':offset===4?'#b7d762':'#96cf60';c.fillRect(0,0,1200,700)}
  if(!winter)for(let i=0;i<1200;i++)oval(rnd()*1200,rnd()*700,4+rnd()*19,1+rnd()*6,i%2?'#cfeb763b':'#53994520')
  // A lazy river runs around the eastern edge of the park.
  const river='M1140 -40Q1070 118 1150 229T1138 497Q1082 558 1118 740'
  if(winter)winter.ice(river)
  else for(const [col,w] of [['#589f54',129],['#ffe5a2',117],['#2aadbb',96],['#57d6d9',83]] as const)path(river,'',col,w)
  if(!winter)for(let j=0;j<80;j++){const y=rnd()*700;oval(1134+Math.sin((y-228)/87)*34+rnd()*48-24,y,3+rnd()*13,1.5,'#c6fff6ad')}
  const road='M-20 324Q220 369 414 336T777 342Q1010 372 1230 320 M596 -30Q527 160 596 330T599 734 M119 347Q39 241 98 80Q148 -20 373 10Q565 14 559 132 M580 638Q221 752 114 587Q47 469 119 347 M576 99Q849 -95 1001 50Q1114 166 1066 342Q1127 519 1014 638T615 608'
  const surface=winter?[['#b9d2e3',77],['#ffffff',70],['#cf9f7c',57],['#ecc8a2',49],['#f6dcbc',36]] as const:[['#76ad50',73],['#e3ab61',64],['#f8cf83',56],['#ffdc98',42]] as const
  for(const [col,w] of surface)path(road,'',col,w)
  for(let j=0;j<380;j++)oval(rnd()*1200,rnd()*700,rnd()*4+1,1.7,'#a2763940')
  for(let j=0;j<160;j++){
    const x=rnd()*1200,y=rnd()*700
    if(x>1060||c.isPointInStroke(new Path2D(road),x*2,y*2))continue
    if(j%4===1)park.flowers(x,y,.55+rnd()*.38);else park.tuft(x,y,.44+rnd()*.5)
  }
  at(1153,333,1,()=>{
    c.rotate(-.12)
    for(let i=-4;i<5;i++)box(i*17-8,-35,17,75,3,'#de9353','#8a512c',2)
    for(const y of [-35,35]){box(-80,y-8,160,10,3,'#fecc78','#93532b',3)
    for(const x of [-70,-20,35,73])box(x-5,y-16,10,25,3,'#bc6b38','#844421')}
    winter?.trimBridge()
  })
  for(let x=-10;x<1230;x+=43){
    park.tree(x,15+rnd()*29,.85+rnd()*.58,Math.floor(rnd()*3))
    if(x<510||x>680)park.tree(x,751+rnd()*25,1+rnd()*.54,Math.floor(rnd()*3))
  }
  for(let y=10;y<765;y+=42){
    if(y<289||y>402)park.tree(rnd()*38,y,.9+rnd()*.47,Math.floor(rnd()*3))
    if(y<284||y>425)park.tree(1200-rnd()*20,y,1+rnd()*.54,2)
  }
  for(const [x,y] of [[117,264],[494,91],[696,249],[1028,307],[107,438],[500,579],[697,613],[1060,451],[105,634],[951,649],[741,78]]){
    park.tree(x,y,.95,Math.floor(rnd()*3));park.bush(x+24,y+4,.78);park.flowers(x-18,y+8,.84);rock(x-36,y+3,.48)
  }
  for(const [x,y] of [[61,259],[113,97],[710,96],[1045,567],[1085,217],[74,541],[521,222],[512,475],[708,452],[403,653]]){
    park.bush(x,y,1);park.bush(x+23,y+6,.72);park.flowers(x+8,y+13,.72)
  }
  winter?.square()
  // Worn stones along the paths.
  for(let i=0;i<8;i++)for(const x of [204,780])oval(x+i*28,349+Math.sin(i)*7+(x===204?-2:5),10,6,'#eabe7f')
  for(let i=0;i<7;i++) oval(624+Math.sin(i*.54)*14,409+i*34,12,6,'#f4c27e')
  centers.forEach(([x,y],i)=>at(x,y,1,()=>{
    const pen=z.pens[offset+i]
    if(pen)return habitat(pen.kind,(i+offset/4)%4)
    if(winter)return winter.rink(i)
    water('M-160 -20C-140 -120 42 -74 105 -67S175 82 44 79S-182 79 -160 -20')
    palm(-128,-11,1.1);palm(-88,-54,.85);bush(130,42,1.3);flowers(114,55)
    for(let j=0;j<5;j++)rock(-85+j*25,61+Math.sin(j)*9,.6)
  }))
  hut()
  winter?.scene(offset/4)
  winter?.banner()
  return winter?.shine
}
