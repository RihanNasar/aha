const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
let still=matchMedia('(prefers-reduced-motion:reduce)').matches, audio, sound=false
function settings(){
 document.documentElement.classList.toggle('still',still)
 $('#motion').textContent=still?'Motion off':'Motion on'
 $('#sound').textContent=sound?'Sound on':'Sound off'
 if(still)document.getAnimations().forEach(a=>a.cancel())
}
$('#motion').onclick=()=>{still=!still;settings()}
function beep(freq=400){
 if(!sound)return
 audio??=new AudioContext()
 audio.resume()
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.connect(g).connect(audio.destination);o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*2,t+.115);g.gain.value=.065;g.gain.exponentialRampToValueAtTime(.0001,t+.19);o.start();o.stop(t+.2)
}
$('#sound').onclick=()=>{sound=!sound;settings();beep()}
const observer=new IntersectionObserver(entries=>entries.forEach(e=>e.target.querySelectorAll('.body,.eye,.shade').forEach(el=>el.style.animationPlayState=e.isIntersecting?'running':'paused')))
const lines=['Boing. Very academic.','I have no bones. Proceed.','Gravity has entered the chat.','You found my good side. All of them.','Locked in. Mostly.']
function build(stage){
 stage.insertAdjacentHTML('beforeend','<span class="shade"></span><button class="pip" aria-label="Bounce Pip"><span class="body"><span class="face"><span class="eyes"><span class="eye"><i></i></span><span class="eye"><i></i></span></span><span class="mouth"></span></span></span></button><div class="pop" role="status"></div>')
 const b=stage.querySelector('button'),pop=stage.querySelector('.pop'),sh=stage.querySelector('.shade'),tiny=stage.classList.contains('mini')
 let flick=0,start,dx=0,dy=0,spin=0,timer,hide,anim,shadow
 function jump(message){
  clearTimeout(timer);clearTimeout(hide);anim?.cancel();shadow?.cancel()
  b.style.transform='';beep(310+spin%4*60)
  const boost=flick; flick=0;const n=spin++%4,side=dx?Math.sign(dx):n===1?-1:1
  pop.textContent='';stage.classList.add('busy')
  if(!still){
   const move=(x,y,r,w,h)=>'translate('+x+'%,'+y+'%) rotate('+r+'deg) scale('+w+','+h+')'
   const frame=(offset,transform,easing='ease-out')=>({offset,transform,easing})
   anim=b.animate([frame(0,'translate('+dx+'px,'+dy+'px)'),frame(.12,move(0,9,0,1.18,.78)),frame(.28,move(side*(13+boost*17),-13-boost*11,side*18,.91,1.1)),frame(.42,move(side*(17+boost*12),-21-boost*9,side*(n===2||boost>.5?190:24),1,1),'ease-in'),frame(.64,move(-side*5,10,side*(n===2||boost>.5?360:-8),1.22,.75)),frame(.8,move(-side*6,-6,side*(n===2||boost>.5?360:-5),.96,1.04),'ease-in'),frame(.93,move(0,4,0,1.08,.93)),frame(1,'none')],850)
   shadow=sh.animate([{transform:'scale(1)'},{transform:'scale(.52)',opacity:.35,offset:.42},{transform:'scale(1.25)',offset:.64},{transform:'scale(1)'}],850)
  }
  dx=dy=0
  timer=setTimeout(()=>{stage.classList.remove('busy');if(message!==false){pop.textContent=message||lines[(spin-1)%lines.length];hide=setTimeout(()=>pop.textContent='',2400)}},still?0:680)
 }
 stage.jump=jump
 b.onpointerdown=e=>{if(!e.isPrimary)return;anim?.cancel();b.setPointerCapture(e.pointerId);start=e;dx=dy=0}
 b.onpointermove=e=>{
  if(still)return
  const rect=stage.getBoundingClientRect()
  if(start){
   const d=tiny?16:rect.width*.22
   dx=Math.max(-d,Math.min(d,e.clientX-start.clientX));dy=Math.max(-d,Math.min(d,e.clientY-start.clientY))
   b.style.transform='translate('+dx+'px,'+dy+'px) rotate('+dx*.36+'deg) scale(1.04,.96)'
  }else{
   b.style.setProperty('--x',((e.clientX-rect.x)/rect.width-.5)*68+'%');b.style.setProperty('--y',((e.clientY-rect.y)/rect.height-.5)*48+'%')
  }
 }
 b.onpointerleave=()=>{b.style.removeProperty('--x');b.style.removeProperty('--y')}
 b.onpointerup=b.onpointercancel=e=>{if(start){flick=tiny?0:Math.min(1,Math.hypot(dx,dy)/Math.max(40,e.timeStamp-start.timeStamp)*1.6);start=null;jump(b.style.visibility==="hidden"?false:undefined)}}
 b.onclick=e=>{if(e.detail===0)jump()}
 observer.observe(stage)
}
all('.stage').forEach(build);settings()
const topics=[
 ['Adding fractions','Revisit','#e43723','85','30','04:32','Two eighths?','Asked to add ¼ + ¼, Rahul added the bottom numbers too. The teacher gave an example, but the answer suggests the rule needs another look.','Keep the size of each slice the same. What’s ⅕ + ⅖?',['3/10','3/5','2/5'],1,'The slices are fifths. One slice plus two makes three fifths.','Draw two quarters of a pizza. Ask Rahul to count the slices and name their size.','Offer a short follow-up on adding fractions. Check the next lesson for an independent answer.'],
 ['Equivalent fractions','Got it','#19825f','90','88','02:06','Half is two quarters because I cut each half into two equal pieces.','Rahul explained why the two amounts are equal in his own words.','Try another one. How many eighths make a half?',['2','4','6'],1,'Eight equal pieces split into two groups gives four in each.','Ask Rahul to draw three different ways to show a half.','This explanation is worth sharing with the teaching team as an example of a student reasoning aloud.'],
 ['Comparing fractions','Check again','#d88700','75','55','07:14','A third is bigger than a fifth. I think it’s because three is smaller?','The comparison is right. A second example would help check whether Rahul can explain why.','Same size pizza. Which slice is bigger?',['1/6','1/8'],0,'Dividing the same pizza into fewer equal parts gives bigger slices.','Draw two equal bars. Split one into sixths and one into eighths. Ask which piece is bigger and why.','Ask the tutor to check this with a fresh example in the next session.'],
 ['Simplifying fractions','Not enough evidence','#797785','80',null,'09:10','Okay, got it.','The tutor showed how to divide both numbers by the same factor. Rahul had no chance to try it independently.','What is 4/8 in simplest form?',['2/4','1/2','1/4'],1,'Divide both 4 and 8 by 4. That leaves 1/2.','Give Rahul a fresh fraction to simplify and ask him to explain each step.','Give the student a chance to try this independently.']
]
let role=0,topic=0
const tabs=all('.tabs button')
tabs.forEach((b,i)=>b.onclick=()=>{role=i;beep(300+i*55);render()})
const names=['Student','Teacher','Institution']
const modes=names.map((name,i)=>{
 try{const saved=localStorage.getItem('aha.scores.'+name);if(saved!==null)return saved==='true'}catch{}
 return i!==0
})
function showMode(){
 const on=modes[role]
 $('#numbers').checked=on
 $('#roleName').textContent=names[role]+' score mode'
 $('#onoff').textContent=on?'On':'Off'
 $('#math').hidden=$('.dial').hidden=!on
 $('#report').classList.toggle('noScores',!on)
 const [,,,exp,comp,time]=topics[topic]
 $('#scores').textContent='Rahul · '+time+(on?' / Explanation '+exp+'/100 · Understanding '+(comp?comp+'/100':'unscored'):'')
}
$('#numbers').onchange=e=>{
 modes[role]=e.target.checked
 try{localStorage.setItem('aha.scores.'+names[role],String(modes[role]))}catch{$('#prefs small').textContent='Applies until you refresh this page.'}
 showMode();beep(modes[role]?490:300)
}
$('#secret').onclick=()=>{
 const box=$('#answer')
 box.hidden=!box.hidden
 $('#secret').setAttribute('aria-expanded',String(!box.hidden))
 $('#secret').textContent=box.hidden?'Let Pip spill it':'Hide answer'
 if(!box.hidden){beep(380);setTimeout(()=>beep(580),125);if(typeof watch!=='undefined')celebrate($('#secret'))}
}
function render(){
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',role===i))
 $('#heading').textContent=['What stuck today?','Tomorrow’s opener','Rahul’s follow-up'][role]
 $('#takeaway').textContent=['You explained equivalent fractions in your own words. Let’s give adding fractions one more go.','Start with two slices of pizza. Ask Rahul what changes when you put them together.','One topic to revisit and one to check. Ask the tutor for a fresh example next lesson.'][role]
 $('#topicName').textContent=topics[topic][0]
 $('#count').textContent=(topic+1)+' / 4'
 if(!still)$('#card').animate([{opacity:.4,transform:'translateY(9px)'},{opacity:1,transform:'none'}],250)
 $('#topics').innerHTML=topics.map(([name,status,color],i)=>'<button class="topic" aria-pressed="'+(i===topic)+'" style="--dot:'+color+'">'+name+'<span>'+status+'</span></button>').join('')
 all('.topic').forEach((b,i)=>b.onclick=()=>{topic=i;beep(350+i*45);render();all('.topic')[i].focus({preventScroll:true})})
 const [name,status,color,exp,comp,time,quote,why,question,answers,correct,reason,teacher,owner]=topics[topic]
 showMode()
 $('#evidence').textContent='“'+quote+'”';$('#readout').textContent=role?why:['You added both bottom numbers. Keep the quarters and count the slices.','You explained it in your own words.','Right answer. Let’s check the reason.','You said “okay” and the class moved on. Let’s try it here.'][topic]
 $('#advice').textContent=[question,teacher,owner][role]
 $('#report .stage').classList.remove('cool');$('#options').replaceChildren();$('#feedback').textContent=''
 if(!role)answers.forEach((a,i)=>{
  let b=document.createElement('button');b.className='option';b.textContent=a
  b.onclick=()=>{$('#feedback').textContent=(i===correct?'That clicked! ':'Take another look. ')+reason;$('#report .stage').jump(false);$('#report .stage').classList.toggle('cool',i===correct)
  if(i===correct){setTimeout(()=>beep(523),100);setTimeout(()=>beep(660),220);b.classList.add('won');celebrate(b)}}
  $('#options').append(b)
 })
}
render()
let q=0
$('#wisdom').onclick=()=>{$('#quote').textContent='“'+['Close the book. What can you still explain?','If you get stuck, find the first step that stopped making sense.','Be like a ball. Take a break from the grind and roll around a little.','Getting it wrong gives you a very specific place to start.','Teach it to me. I have time. And no calendar.'][q++%5]+'”';$('#meet .stage').jump(false)}
