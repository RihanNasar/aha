// The film section: Maya types her question and loses her nerve. Sending it for her starts the film.
;(() => {
 const room=document.querySelector('#film'), video=room.querySelector('video'), draft=room.querySelector('.draft'), send=room.querySelector('#send'), sky=room.querySelector('.sky')
 const wait=ms=>new Promise(r=>setTimeout(r,still?0:ms)), q='Why is an eighth smaller?'
 let shown=false, played=false
 async function scene(){
  for(const b of room.querySelectorAll('.bubble')){await wait(650);b.classList.add('in')}
  await wait(700)
  while(!played){
   for(let i=1;i<=q.length&&!played;i++){draft.textContent=q.slice(0,i);await wait(70+Math.random()*60)}
   await wait(1300); room.classList.add('shy'); await wait(500)
   for(let i=q.length;i>=0&&!played;i--){draft.textContent=q.slice(0,i);await wait(28)}
   room.classList.remove('shy'); room.classList.add('ask'); await wait(2600)
  }
 }
 new IntersectionObserver(([e],o)=>{if(e.isIntersecting&&!shown){shown=true;o.disconnect();if(still){draft.textContent=q;room.classList.add('ask')}else scene()}},{threshold:.45}).observe(room)
 function burst(kind,n,x0=.5,y0=.45){
  if(still)return
  const box=room.querySelector('.lid').getBoundingClientRect()
  for(let i=0;i<n;i++){
   const p=document.createElement('i');p.className='fly '+kind;p.setAttribute('aria-hidden','true')
   p.style.left=box.left+box.width*(x0+(Math.random()-.5)*.5)+'px';p.style.top=box.top+box.height*y0+'px'
   if(kind==='bit')p.style.background=['#ff392b','#d6ceff','#ffe5ab','#7fd8b4'][i%4]
   document.body.append(p)
   const a=Math.random()*Math.PI*2, d=120+Math.random()*(kind==='bit'?260:160)
   p.animate([{transform:'translate(-50%,-50%) scale(.2)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*d}px),calc(-50% + ${Math.sin(a)*d-90}px)) scale(${.8+Math.random()*.7}) rotate(${(Math.random()-.5)*160}deg)`,opacity:0}],{duration:1400+Math.random()*900,easing:'cubic-bezier(.15,.75,.3,1)'}).finished.finally(()=>p.remove())
  }
 }
 const cues=[[21.2,()=>burst('heart',4,.35,.4)],[38.6,()=>burst('star',14,.3,.25)],[40.4,()=>burst('heart',10,.3,.3)],[42.6,()=>burst('bit',46,.5,.45)]]
 let next=0
 video.addEventListener('timeupdate',()=>{while(next<cues.length&&video.currentTime>=cues[next][0])cues[next++][1]()})
 video.addEventListener('seeked',()=>{next=cues.findIndex(c=>c[0]>video.currentTime);if(next<0)next=cues.length})
 video.addEventListener('ended',()=>{room.classList.add('done');room.classList.remove('playing')})
 async function play(){
  played=true; room.classList.remove('ask','shy','done'); draft.textContent=q
  room.classList.add('sent'); beep(520); setTimeout(()=>beep(780),110); room.querySelector('.lidpip').jump?.('Go, Maya!')
  await wait(650); room.classList.add('playing'); video.currentTime=0; next=0; video.controls=true
  video.play().catch(()=>{video.muted=true;video.play()})
  sky.scrollIntoView({behavior:still?'auto':'smooth',block:'center'})
 }
 send.onclick=play
 room.querySelector('#again').onclick=play
})()
