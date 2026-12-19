const watch=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');watch.unobserve(e.target)}}),{threshold:.25})
watch.observe($('#summary'));watch.observe($('#flip'))
$('#flip').onclick=()=>{
 const open=$('#flip').getAttribute('aria-pressed')!=='true'
 $('#flip').setAttribute('aria-pressed',open)
 $('.front').setAttribute('aria-hidden',open);$('.back').setAttribute('aria-hidden',!open)
 $('#hint').textContent=open?'Keep the quarters. Add the slices.':'Tap the card. I’ve seen this episode.'
 $('#how .stage').jump(false);setTimeout(()=>beep(open?485:240),95)
}
function turn(d){topic=(topic+4+d)%4;render();beep(330+topic*55)}
$('#prev').onclick=()=>turn(-1);$('#forward').onclick=()=>turn(1)
let touch
$('#card').addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true})
$('#card').addEventListener('touchend',e=>{if(!touch)return;let t=e.changedTouches[0],x=t.clientX-touch.clientX,y=t.clientY-touch.clientY;if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y)*1.5)turn(x<0?1:-1);touch=null},{passive:true})
function celebrate(b){
 if(still)return
 let r=b.getBoundingClientRect()
 for(let i=0;i<10;i++){
  let p=document.createElement('i');p.className='speck';p.style.left=r.left+r.width/2+'px';p.style.top=r.top+10+'px';p.style.background=['#ff392b','#a388ff','#17955f'][i%3];document.body.append(p)
  const a=i*Math.PI/5
  p.animate([{transform:'scale(.6)'},{transform:'translate('+Math.sin(a)*65+'px,'+(Math.cos(a)*55-40)+'px) scale(0)'}],{duration:570,easing:'ease-out'}).finished.catch(()=>{}).finally(()=>p.remove())
 }
}
let flight
function fling(b,vx,vy){
 if(still||flight)return
 const box=b.getBoundingClientRect(),f=document.createElement('div')
 f.className='flying';f.setAttribute('aria-hidden','true');f.inert=true
 f.innerHTML='<span class="pip">'+b.innerHTML+'</span>';document.body.append(f)
 const size=Math.min(112,innerWidth*.2),radius=size/2
 f.style.width=size+'px'
 let x=box.left+box.width/2,y=box.top+box.height/2,t0=performance.now(),last=t0,angle=0,hit=0,noise=0,land
 const clamp=(n,max)=>Math.max(-max,Math.min(n,max))
 vx=clamp(vx,1.9);vy=clamp(vy,1.5)
 b.style.visibility='hidden';b.style.transform=''
 function finish(){f.remove();b.style.visibility='';flight=null}
 flight=finish
 function tick(t){
  if(flight!==finish)return
  const dt=Math.min(32,t-last),age=t-t0;last=t
  if(still||age>=2100){finish();return}
  let scale=1+Math.max(0,1-age/210)**2*(box.width/size-1)
  if(age<1570){
   vy+=dt*.0022;x+=vx*dt;y+=vy*dt;angle+=vx*dt*.13
   if(x<radius||x>innerWidth-radius){x=Math.max(radius,Math.min(innerWidth-radius,x));vx*=-.87;hit=t}
   if(y<radius||y>innerHeight-radius){y=Math.max(radius,Math.min(innerHeight-radius,y));vy*=-.85;hit=t}
   if(hit===t&&t-noise>185){beep(230+Math.min(220,Math.abs(vy)*130));noise=t}
  }else{
   land??={x,y,angle}
   const dest=b.getBoundingClientRect(),p=1-(1-(age-1570)/530)**3
   if(dest.bottom<0||dest.top>innerHeight){finish();return}
   x=land.x+(dest.left+dest.width/2-land.x)*p;y=land.y+(dest.top+dest.height/2-land.y)*p
   angle=(land.angle%360)*(1-p);scale=1+p*(dest.width/size-1)
  }
  const squash=hit?Math.max(0,1-(t-hit)/135)*.25:0
  f.style.transform='translate3d('+(x-radius)+'px,'+(y-radius)+'px,0) rotate('+angle+'deg) scale('+scale*(1+squash)+','+scale*(1-squash)+')'
  requestAnimationFrame(tick)
 }
 tick(t0)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flight?.()})
for(const b of all('.stage:not(.mini) .pip')){
 const down=b.onpointerdown,move=b.onpointermove,up=b.onpointerup
 let origin,recent,prev
 b.onpointerdown=e=>{
  if(!e.isPrimary)return
  down(e);origin=prev=recent=e;b.classList.add('grab')
 }
 b.onpointermove=e=>{
  move(e);if(!origin)return
  if(e.timeStamp-recent.timeStamp>35){prev=recent;recent=e}
 }
 b.onpointerup=b.onpointercancel=e=>{
  if(!origin)return
  b.classList.remove('grab')
  const dt=Math.max(28,e.timeStamp-prev.timeStamp),vx=(e.clientX-prev.clientX)/dt,vy=(e.clientY-prev.clientY)/dt
  const distance=Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)
  const slow=Math.hypot(vx,vy)<=.32
  const launch=e.type==='pointerup'&&!still&&!flight&&((!slow&&distance>32)||distance>78)
  const launchX=slow?(e.clientX-origin.clientX)/140:vx, launchY=slow?(e.clientY-origin.clientY)/140:vy
  origin=null
  if(launch){fling(b,launchX,launchY);up(e);b.getAnimations().forEach(a=>a.cancel());}
  else up(e)
 }
}
