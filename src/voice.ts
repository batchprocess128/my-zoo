import {validVoice,type Animal} from './zoo'

export const voicePanel=`<section class="voicebox">
  <h3>Voice box</h3>
  <p class="note">Record an animal noise for up to 5 seconds. Only sounds you keep go into the zoo and its save files.</p>
  <div class="voiceButtons">
    <button id="record">● Record</button><button id="listen" class="sub">▶ Play</button>
    <button id="keep" class="green" hidden>Keep sound</button>
    <button id="discard" class="sub" hidden>Discard</button>
    <button id="remove" class="sub" hidden>Remove</button>
  </div>
  <p id="micStatus" role="status" class="note"></p>
</section>`

// A recording belongs only to this open editor. Never start the mic on page load.
export function voiceBox(root:HTMLElement,animal:Animal,save:()=>boolean){
  const button=(id:string)=>root.querySelector<HTMLButtonElement>('#'+id)!
  const record=button('record'),play=button('listen'),keep=button('keep')
  const remove=button('remove'),discard=button('discard')
  const status=root.querySelector<HTMLElement>('#micStatus')!
  let stream:MediaStream|undefined,recorder:MediaRecorder|undefined,audio:HTMLAudioElement|undefined
  let take='',timer=0,tick=0,closed=false,attempt=0
  let state:'idle'|'asking'|'recording'|'saving'='idle',confirming=false
  function stopAudio(){
    audio?.pause();audio=undefined
  }
  function release(){
    clearTimeout(timer);clearInterval(tick)
    stream?.getTracks().forEach(t=>t.stop());stream=undefined
  }
  function update(message:string){
    const busy=state!=='idle'
    record.disabled=state==='saving'
    record.textContent=state==='recording'?'■ Stop':state==='asking'?'Cancel':take||animal.voice?'● Record again':'● Record'
    record.classList.toggle('recording',state==='recording')
    play.disabled=busy||!(take||animal.voice)
    play.textContent=audio?'■ Stop sound':take?'▶ Preview':'▶ Play'
    keep.hidden=discard.hidden=busy||!take
    remove.hidden=busy||!!take||!animal.voice
    remove.textContent=confirming?'Confirm removal':'Remove'
    status.textContent=message
  }
  function cancel(){
    attempt++
    if(recorder?.state==='recording')recorder.stop()
    release();stopAudio();state='idle'
  }
  function finish(){
    if(state!=='recording')return
    state='saving';update('Getting your sound ready…')
    if(recorder?.state==='recording')recorder.stop()
    release()
  }
  record.onclick=async()=>{
    if(state==='recording')return finish()
    if(state==='asking'){cancel();update('Canceled.');return}
    confirming=false;stopAudio()
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){
      update('The microphone is unavailable here. Try opening the game in Chrome or Safari.');return
    }
    const id=++attempt
    state='asking';update('Waiting for microphone permission…')
    const fail=(message:string)=>{
      if(closed||id!==attempt)return
      cancel();update(message)
    }
    try{
      const input=await navigator.mediaDevices.getUserMedia({audio:true})
      if(closed||id!==attempt){input.getTracks().forEach(t=>t.stop());return}
      stream=input
      const mimeType=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))
      if(!mimeType){fail('This browser cannot record a supported sound. Try Chrome or Safari.');return}
      const rec=recorder=new MediaRecorder(input,{mimeType,audioBitsPerSecond:32000})
      const chunks:Blob[]=[]
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      rec.onerror=()=>fail('Recording stopped. Please try again.')
      rec.onstop=()=>{
        if(closed||id!==attempt)return
        release()
        const clip=new Blob(chunks,{type:mimeType.split(';')[0]})
        if(!clip.size||clip.size>149900){fail('Try recording again with a short sound.');return}
        const reader=new FileReader()
        reader.onerror=()=>fail('Please try recording again.')
        reader.onload=()=>{
          if(closed||id!==attempt)return
          if(!validVoice(reader.result)){fail('Try recording again.');return}
          take=reader.result;state='idle'
          update('Listen to your noise. Tap Keep sound to give it to your animal.')
        }
        reader.readAsDataURL(clip)
      }
      rec.start();state='recording'
      const end=Date.now()+5000
      const countdown=()=>update('Recording… '+Math.max(1,Math.ceil((end-Date.now())/1000))+' seconds left')
      countdown();tick=window.setInterval(countdown,250);timer=window.setTimeout(finish,5000)
    }catch(error){
      fail(error instanceof DOMException&&error.name==='NotAllowedError'?
        'Microphone permission is off. Ask a grown-up to allow it in this browser, then try again.':
        'Could not start the microphone. Check that it is available and try again.')
    }
  }
  play.onclick=()=>{
    confirming=false
    if(audio){stopAudio();update('');return}
    const sound=take||animal.voice
    if(!sound)return
    const player=audio=new Audio(sound)
    const done=(msg:string)=>{if(audio===player){audio=undefined;update(msg)}}
    player.onended=()=>done(take?'Tap Keep sound to save this noise.':'')
    player.onerror=()=>done('This browser could not play the sound.')
    update(take?'Previewing your new sound…':'Playing the saved sound…')
    player.play().catch(()=>done('This browser could not play the sound.'))
  }
  keep.onclick=()=>{
    if(!take)return
    stopAudio();animal.voice=take;take=''
    update(save()?'Sound saved!':'Sound added. Save a file before leaving.')
  }
  discard.onclick=()=>{stopAudio();take='';update('Recording discarded.')}
  remove.onclick=()=>{
    stopAudio()
    if(!confirming){confirming=true;update('Remove this voice from the current zoo? Older files and checkpoints keep their copies.');return}
    confirming=false;delete animal.voice
    update(save()?'Sound removed.':'Sound removed here. Save a file before leaving.')
  }
  function hide(){
    if(document.hidden){cancel();update('Microphone off.')}
  }
  document.addEventListener('visibilitychange',hide)
  window.addEventListener('pagehide',cancel)
  update(animal.voice?'Press Play to hear your animal.':'Tap Record when you’re ready.')
  return ()=>{
    closed=true;cancel()
    document.removeEventListener('visibilitychange',hide)
    window.removeEventListener('pagehide',cancel)
  }
}
