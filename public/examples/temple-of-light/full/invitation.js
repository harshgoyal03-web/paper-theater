'use strict';
const $ = id => document.getElementById(id);
const all = (selector, value) => document.querySelectorAll(selector).forEach(el=>el.textContent=value);
const root = document.documentElement;
const video = $('film'), music = $('song'), audioButton = $('sound');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const w = wedding, couple = w.first+' & '+w.second;
const [year,month,day] = w.date.split('-').map(Number);
const start = new Date(w.date+'T'+w.events[0][0]+':00+05:30');
const eventDate = new Date(year,month-1,day);
const longDate = eventDate.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const formatTime = time => {
  const [h,m]=time.split(':');
  return (h%12||12)+':'+m+(h<12?' AM':' PM');
};
document.title = couple+' · A wedding invitation';
all('[data-first]',w.first);
all('[data-second]',w.second);
all('[data-couple]',couple);
all('[data-place]',w.venue+', '+w.city);
all('[data-date]',longDate);
$('palace').textContent = w.venue;
$('address').textContent = w.address;
const destination=encodeURIComponent(w.venue+', '+w.address+', India');
$('route').href='https://www.google.com/maps/dir/?api=1&destination='+destination;
const mapFrame=$('map');
mapFrame.title='Map: '+w.venue;
mapFrame.addEventListener('load',()=>{if(mapFrame.src)mapFrame.classList.add('is-ready')});
new IntersectionObserver(([entry],observer)=>{
  if(!entry.isIntersecting)return;
  observer.disconnect();
  mapFrame.src='https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s'+destination+'!6i13';
},{rootMargin:'1000px 0px'}).observe(mapFrame);
$('start').textContent = w.events[0][1]+' at '+formatTime(w.events[0][0])+' IST';
$('deadline').textContent = 'Kindly reply by '+w.replyBy;

// One continuous soundtrack. Embedded previews stay silent until opened.
let musicStarted=window.self===window.top;
let musicChannel, lastStart=0;
try{
  musicChannel=new BroadcastChannel('temple-of-light-mangal-rang');
  musicChannel.onmessage=({data})=>{
    if(data<lastStart||music.paused||music.muted)return;
    music.muted=true;
    updateAudio();
  };
}catch{
  // Some local-file and embedded contexts only support visibility events.
}
function updateAudio(){
  const on=!music.muted&&!music.paused&&!music.error;
  audioButton.setAttribute('aria-pressed',String(on));
  audioButton.title=on?'Mute music':'Unmute music';
  audioButton.setAttribute('aria-label',audioButton.title);
}
function startMusic(){
  musicStarted=true;
  if(!document.hidden&&music.paused){
    lastStart=performance.timeOrigin+performance.now();
    // Retry blocked autoplay on the opening tap, without restarting the song.
    music.play().catch(updateAudio);
  }
  updateAudio();
}
music.addEventListener('playing',()=>{
  if(!music.paused&&!music.muted)musicChannel?.postMessage(lastStart);
  updateAudio();
});
for(const event of ['play','pause','volumechange','error'])music.addEventListener(event,updateAudio);
audioButton.onclick=()=>{
  if(music.paused){
    music.muted=false;
    startMusic();
    return;
  }
  music.muted=!music.muted;
  if(!music.muted){
    lastStart=performance.timeOrigin+performance.now();
    musicChannel?.postMessage(lastStart);
  }
  updateAudio();
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)music.pause();
  else if(musicStarted)startMusic();
});
window.addEventListener('pagehide',()=>music.pause());
window.addEventListener('pageshow',event=>{if(event.persisted&&musicStarted)startMusic()});
if(musicStarted)startMusic();
else updateAudio();
function element(tag,text,cls){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
// Royal 3D tear-off pad calendar (days 1 -> wedding day)
const pad = $('pad');
function buildPad(){
  pad.replaceChildren();
  const head = element('div', undefined, 'pad-head');
  const ringL = element('span', undefined, 'pad-ring left');
  const ringR = element('span', undefined, 'pad-ring right');
  const monthLabel = element('span', eventDate.toLocaleDateString('en-GB', {month:'long', year:'numeric'}), 'pad-month');
  head.append(ringL, ringR, monthLabel);
  const stack = element('div', undefined, 'pad-stack');
  // Base stationary target sheet (wedding day)
  const makeSheet = (dNum, isTarget, peelIdx) => {
    const dt = new Date(year, month - 1, dNum);
    const sheet = element('div', undefined, 'pad-sheet' + (isTarget ? ' target' : ' peel'));
    sheet.append(
      element('b', String(dNum)),
      element('span', dt.toLocaleDateString('en-GB', {weekday:'long'}))
    );
    if (!isTarget) {
      sheet.setAttribute('aria-hidden', 'true');
      sheet.style.zIndex = String(day - dNum + 1);
      sheet.style.setProperty('--d', (0.28 + peelIdx * 0.24).toFixed(2) + 's');
    }
    return sheet;
  };
  stack.append(makeSheet(day, true, 0));
  for (let dNum = day - 1; dNum >= 1; dNum--) {
    stack.append(makeSheet(dNum, false, dNum - 1));
  }
  pad.append(head, stack);
}
buildPad();
const replayPad = () => {
  const cal = pad.closest('.calendar');
  cal.classList.remove('in');
  void cal.offsetWidth;
  cal.classList.add('in');
};
pad.onclick = replayPad;
pad.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replayPad(); } };
$('add').onclick=()=>{
  const utc=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  const esc=t=>t.replace(/[\\;,]/g,'\\$&');
  const end=new Date(w.date+'T'+w.events.at(-1)[0]+':00+05:30');
  end.setMinutes(end.getMinutes()+30);
  const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wedding invitation//EN','BEGIN:VEVENT',
    'UID:'+w.date+'-'+encodeURIComponent(couple)+'@invitation','DTSTAMP:'+utc(new Date()),
    'DTSTART:'+utc(start),'DTEND:'+utc(end),'SUMMARY:'+esc(couple+' · Wedding'),
    'LOCATION:'+esc(w.venue+', '+w.address),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const a=element('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
  a.download='wedding.ics';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
for(const [time,name,details] of w.events){
  const row=element('li'),info=element('div');
  info.append(element('h3',name),element('p',details));
  const [hour,period]=formatTime(time).split(' ');
  const stamp=element('time',hour);
  stamp.dateTime=time;
  stamp.append(element('small',period));
  row.append(stamp,info);
  $('timeline').append(row);
}
const enter=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if(isIntersecting){target.classList.add('in');enter.unobserve(target)}
}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>enter.observe(el));

// The timeline runs from the first diamond to the last. Draw the candle
// light in the same contained 9:16 frame as the photograph.
const eventsSec=$('events'), timeline=$('timeline'), rows=[...timeline.children];
const magic=$('events-magic'), pen=magic.getContext('2d');
const lamps=[[.58,.155],[.53,.36],[.275,.4],[.77,.22],[.1,.30],[.87,.31],
  [.215,.48],[.67,.48],[.15,.77],[.78,.78],[.205,.88],[.70,.89],[.12,.985],[.81,.985]];
const embers=Array.from({length:42},()=>({
  x:Math.random(),y:Math.random(),speed:.018+Math.random()*.032,phase:Math.random()*6.28
}));
let magicWidth=0, magicHeight=0, magicFrame=0, visibleEvents=false;
function drawLine(){
  if(!timeline.offsetHeight)return;
  const first=rows[0].offsetTop+22, last=rows.at(-1).offsetTop+22;
  const y=innerHeight*.61-timeline.getBoundingClientRect().top;
  const fill=reduced?1:Math.max(0,Math.min(1,(y-first)/(last-first||1)));
  timeline.style.setProperty('--first',first+'px');
  timeline.style.setProperty('--length',(last-first)+'px');
  timeline.style.setProperty('--fill',fill);
  let active=null;
  for(const row of rows){
    const passed=row.offsetTop+22<=y;
    if(passed)active=row;
    if(passed||reduced)row.classList.add('lit');
  }
  for(const row of rows)row.classList.toggle('active-step',!reduced&&active===row&&y<last+130);
}
function resizeMagic(){
  if(!visibleEvents)return;
  drawLine();
  if(reduced)return;
  magicWidth=magic.clientWidth;magicHeight=magic.clientHeight;
  const dpr=Math.min(devicePixelRatio||1,2);
  magic.width=magicWidth*dpr;magic.height=magicHeight*dpr;
  pen.setTransform(dpr,0,0,dpr,0,0);
}
function tickMagic(now){
  magicFrame=0;
  if(!visibleEvents||document.hidden||reduced)return;
  const t=now/1000, w=Math.min(magicWidth,magicHeight*9/16), h=w*16/9;
  const left=(magicWidth-w)/2, top=(magicHeight-h)/2;
  pen.clearRect(0,0,magicWidth,magicHeight);
  pen.globalCompositeOperation='lighter';
  lamps.forEach(([u,v],i)=>{
    const x=left+u*w,y=top+v*h;
    const flicker=.8+.13*Math.sin(t*4+i*2.3)+.07*Math.sin(t*11+i);
    const r=w*.063*flicker;
    const g=pen.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffe5a8ab');g.addColorStop(.19,'#ffb84c55');g.addColorStop(1,'#ff912500');
    pen.fillStyle=g;pen.fillRect(x-r,y-r,2*r,2*r);
  });
  for(const m of embers){
    const y=1-(m.y+t*m.speed)%1;
    const x=left+w*m.x+10*Math.sin(t+m.phase);
    const twinkle=(.58+.4*Math.sin(t*2.5+m.phase))*Math.sin(y*Math.PI);
    pen.fillStyle='rgba(255,208,119,'+twinkle+')';
    pen.beginPath();pen.arc(x,top+y*h,.45+twinkle*1.15,0,2*Math.PI);pen.fill();
  }
  magicFrame=requestAnimationFrame(tickMagic);
}
function wakeMagic(){
  if(visibleEvents&&!magicFrame&&!reduced)magicFrame=requestAnimationFrame(tickMagic);
}
new IntersectionObserver(([entry])=>{
  visibleEvents=entry.isIntersecting;
  if(visibleEvents){resizeMagic();wakeMagic()}
}).observe(eventsSec);
new ResizeObserver(resizeMagic).observe(eventsSec);
document.addEventListener('visibilitychange',wakeMagic);
window.addEventListener('scroll',()=>{if(visibleEvents)drawLine()},{passive:true});
window.addEventListener('resize',resizeMagic);
function countdown(){
  const minutes=Math.max(0,Math.floor((start-Date.now())/60000));
  $('countdown').replaceChildren();
  if(!minutes){$('until').textContent='Our wedding day';$('countdown').textContent=longDate;return}
  for(const [n,label] of [[Math.floor(minutes/1440),'day'],[Math.floor(minutes/60)%24,'hour'],[minutes%60,'minute']]){
    const s=element('span');
    if($('countdown').childElementCount){
      const colon=element('i',':');
      colon.setAttribute('aria-hidden','true');$('countdown').append(colon);
    }
    s.append(element('b',n),element('small',label+(n===1?'':'s')));
    $('countdown').append(s);
  }
}
countdown();setInterval(countdown,30000);
const form=$('response');
function syncForm(){
  $('preferences').hidden=$('preferences').disabled=form.elements.attend.value!=='Yes, with pleasure';
}
form.onchange=syncForm;
syncForm();
form.onsubmit=e=>{
  e.preventDefault();syncForm();
  const data=new FormData(form);
  const lines=['Wedding RSVP · '+couple+' · '+longDate,data.get('guest').trim(),data.get('attend')];
  for(const [key,label] of Object.entries({party:'Joining me',meal:'Meal',diet:'Dietary needs',drink:'Drink',song:'Song',message:'Message'})){
    const val=data.get(key)?.trim();
    if(val)lines.push(label+': '+val);
  }
  $('summary').textContent=lines.join('\n');
  $('send').href='https://wa.me/'+w.whatsapp+'?text='+encodeURIComponent(lines.join('\n'));
  form.hidden=true;$('reply').hidden=false;
  $('reply').querySelector('h3').focus();
  $('rsvp').scrollIntoView();
};
$('edit').onclick=()=>{
  form.hidden=false;$('reply').hidden=true;
  form.elements.guest.focus({preventScroll:true});$('rsvp').scrollIntoView();
};
const share=couple+' · '+longDate+' · '+w.venue+', '+w.city;
$('share').href='https://wa.me/?text='+encodeURIComponent(share+(/^https:$/.test(location.protocol)?'\n'+location.origin+location.pathname+'?v=ram-mandir-2':''));
