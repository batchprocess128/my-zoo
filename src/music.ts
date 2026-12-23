// An original waltz for a stroll around the zoo. The browser plays every note,
// so there are no audio files to download and it works offline.
// Each bar has a chord and six steps. A dash lets the last note ring.
export const song=[
  ['G','B4 - D5 - - -'],['Em','E5 - D5 - B4 -'],['C','C5 - - E5 - -'],['D','D5 - - A4 - -'],
  ['G','B4 - D5 - G5 -'],['Em','F#5 - E5 - - -'],['Am','E5 - C5 - A4 -'],['D','D5 - - - - -'],
  ['G','B4 - D5 - - -'],['Em','E5 - D5 - B4 -'],['C','C5 - E5 - G5 -'],['D','F#5 - - E5 D5 -'],
  ['Bm','D5 - B4 - - -'],['C','E5 - C5 - - E5'],['D','D5 - A4 - C5 -'],['G','B4 - - - - -'],
  ['C','G5 - E5 - - -'],['D','F#5 - D5 - - -'],['Bm','D5 - F#5 - A5 -'],['Em','G5 - - - - -'],
  ['C','E5 - G5 - E5 -'],['Am','C5 - E5 - C5 -'],['D','D5 - E5 - F#5 -'],['D','A5 - - F#5 - -'],
  ['G','G5 - D5 - - -'],['Em','E5 - D5 - B4 -'],['C','C5 - E5 - G5 -'],['D','F#5 - - E5 D5 -'],
  ['Bm','D5 - B4 - - -'],['C','E5 - C5 - - E5'],['D','D5 - C5 - A4 -'],['G','G4 - - - - -']
] as const
export const chords={
  G:['G2','D3','G3','B3'],Em:['E2','B2','G3','B3'],C:['C3','G3','C4','E4'],
  D:['D3','A3','D4','F#4'],Am:['A2','E3','A3','C4'],Bm:['B2','F#3','B3','D4']
}
export const step=.34
export function pitch(note:string){
  const [,letter,sharp,octave]=/^([A-G])(#?)(\d)$/.exec(note)!
  const semitone={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[letter]!+(sharp?1:0)+(Number(octave)-4)*12
  return 440*2**((semitone-9)/12)
}
// A soft music box: a round tone with a short, bright tap on top.
function pluck(ctx:BaseAudioContext,out:AudioNode,note:string,time:number,level:number,length:number){
  for(const [ratio,share,ring] of [[1,1,length],[4,.12,.22]]){
    const tone=ctx.createOscillator(),gain=ctx.createGain()
    tone.type=ratio===1?'triangle':'sine'
    tone.frequency.value=pitch(note)*ratio
    gain.gain.setValueAtTime(0,time)
    gain.gain.linearRampToValueAtTime(level*share,time+.008)
    gain.gain.exponentialRampToValueAtTime(.001,time+ring)
    tone.connect(gain).connect(out)
    tone.start(time);tone.stop(time+ring)
  }
}
// A quiet hum under the box fills the space between notes.
function hum(ctx:BaseAudioContext,out:AudioNode,note:string,time:number){
  const tone=ctx.createOscillator(),gain=ctx.createGain(),bar=6*step
  tone.frequency.value=pitch(note)
  gain.gain.setValueAtTime(0,time)
  gain.gain.linearRampToValueAtTime(.055,time+bar*.4)
  gain.gain.linearRampToValueAtTime(0,time+bar*1.3)
  tone.connect(gain).connect(out)
  tone.start(time);tone.stop(time+bar*1.3)
}
// After dark, half of the accompaniment rests and the tune plays more softly.
export function playBar(ctx:BaseAudioContext,out:AudioNode,bar:number,time:number,night=false){
  const [chord,tune]=song[bar%song.length]
  const [bass,low,middle,high]=chords[chord]
  ;[bass,low,middle,high,middle,low].forEach((note,i)=>{
    if(!night||i%2===0)pluck(ctx,out,note,time+i*step,i?.19:.28,i?1.7:2.4)
  })
  tune.split(' ').forEach((note,i)=>{
    if(note!=='-')pluck(ctx,out,note,time+i*step,night?.32:.42,2.4)
  })
  hum(ctx,out,middle,time);hum(ctx,out,high,time)
}
// Send notes through a warm filter and a quiet echo.
export function room(ctx:BaseAudioContext){
  const input=ctx.createBiquadFilter(),echo=ctx.createDelay(),again=ctx.createGain(),out=ctx.createGain()
  input.type='lowpass';input.frequency.value=3200
  echo.delayTime.value=step*1.5;again.gain.value=.22
  input.connect(out);input.connect(echo);echo.connect(again);again.connect(echo);again.connect(out)
  return {input,out}
}

const key='game-studio:draw-zoo:music',volume=.3
export function soundtrack(isNight:()=>boolean){
  const holds=new Set<string>()
  let on=true,ctx:AudioContext|undefined,desk:ReturnType<typeof room>|undefined
  let bar=0,next=0,rest=0
  try{on=localStorage.getItem(key)!=='off'}catch{ /* Music still works without storage. */ }
  function compose(){
    if(ctx?.state!=='running')return
    while(next<ctx.currentTime+1){
      next=Math.max(next,ctx.currentTime+.1)
      playBar(ctx,desk!.input,bar++,next,isNight())
      next+=6*step
    }
  }
  // Suspending keeps our place in the tune and leaves nothing for a microphone to hear.
  function update(){
    if(!ctx)return
    const play=on&&!holds.size&&!document.hidden
    clearTimeout(rest)
    desk!.out.gain.cancelScheduledValues(ctx.currentTime)
    desk!.out.gain.setTargetAtTime(play?volume:0,ctx.currentTime,play?.4:.025)
    if(play)ctx.resume().then(compose,()=>{})
    else rest=window.setTimeout(()=>ctx!.suspend(),120)
  }
  // Browsers only allow sound after a tap or a key press.
  function wake(){
    if(!on||typeof AudioContext==='undefined')return
    if(!ctx){
      ctx=new AudioContext()
      desk=room(ctx);desk.out.gain.value=0;desk.out.connect(ctx.destination)
      setInterval(compose,300)
      update()
    }else if(ctx.state!=='running')update()
  }
  document.addEventListener('click',wake,true)
  document.addEventListener('keydown',wake,true)
  document.addEventListener('visibilitychange',update)
  return {
    isOn:()=>on,
    toggle(){
      on=!on
      try{localStorage.setItem(key,on?'on':'off')}catch{ /* The choice lasts for this visit. */ }
      wake();update()
    },
    hold(reason:string,active:boolean){
      if(holds.has(reason)===active)return
      if(active)holds.add(reason)
      else holds.delete(reason)
      update()
    }
  }
}
