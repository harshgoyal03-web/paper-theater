document.querySelectorAll('.rv,.win,.stg,.pi').forEach(el=>el.classList.add('is-in'));
document.querySelectorAll('.eve li').forEach(el=>el.classList.add('is-lit'));
function toggleCard(id,trigger,action){
  const element=document.getElementById(id);
  if(!element)return;
  element.onclick=action;
  element.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}};
  document.getElementById(trigger).onclick=action;
}
toggleCard('vellum','invOpen',()=>{
  document.querySelector('.vellum').classList.add('is-away');
  document.querySelector('.inv').classList.add('is-open');
});
toggleCard('pullCard','pullOpen',()=>{
  const out=document.getElementById('pull').classList.toggle('is-out');
  document.getElementById('pullOpen').textContent=out?'Close':'Tap to open';
});
