(() => {
  const $ = (q, base=document)=>base.querySelector(q);
  const all = (q, base=document)=>[...base.querySelectorAll(q)];
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const choose=(q,active)=>all(q).forEach(b=>b.setAttribute('aria-pressed',String(b===active)));
  if($('#hero-film')){
    $('[data-feature]').onclick=()=>{
      const slug=$('[data-feature]').dataset.feature;
      const card=all('#mag article').find(c=>c.dataset.slug===slug);
      if(card)$('[data-expand-btn]',card).click();
    };
  }
  // Keep the invitation's original phone layout at every preview size.
  const fitScaledFrames = () => {
    all('iframe.scaled-site').forEach(frame=>{
      const wrap=frame.parentElement;
      if(!wrap)return;
      const scale=wrap.clientWidth/390;
      if(!scale)return;
      frame.style.width='390px';
      frame.style.height=Math.round(wrap.clientHeight/scale)+'px';
      frame.style.transform='scale('+scale+')';
    });
  };
  window.fitScaledFrames = fitScaledFrames;
  all('iframe.scaled-site').forEach(frame=>{
    const wrap=frame.parentElement;
    new ResizeObserver(fitScaledFrames).observe(wrap);
  });
  fitScaledFrames();
  const move=(frame,y)=>frame.contentWindow.scrollTo({top:y,behavior:reduced?'instant':'smooth'});
  window.nextPanel=frame=>{
    const doc=frame.contentDocument,win=frame.contentWindow;
    if(!doc||!win)return;
    const next=all('main section[data-block]',doc).find(el=>el.getBoundingClientRect().top>24);
    const max=doc.documentElement.scrollHeight-win.innerHeight;
    const target=next?win.scrollY+next.getBoundingClientRect().top:win.scrollY+win.innerHeight*.88;
    move(frame,win.scrollY>=max-5?0:Math.min(target,max));
  };
  all('[data-next]').forEach(b=>b.onclick=()=>window.nextPanel($('.showcase .scaled-site')));
  const tour=$('.walkthrough iframe');
  if(tour){
    all('[data-page]').forEach((btn,i)=>btn.onclick=()=>{
      const el=all('main section[data-block]',tour.contentDocument)[i];
      if(!el)return;
      choose('[data-page]',btn);
      move(tour,el.getBoundingClientRect().top+tour.contentWindow.scrollY);
    });
  }

  all('[data-show]').forEach(b=>b.onclick=()=>{
    const d=document.getElementById(b.dataset.show);
    d.showModal();
    if($('.pages',d)) $('.pages',d).scrollTop=0;
  });
  all('dialog').forEach(d=>{
    $('.dismiss',d).onclick=()=>d.close();
    d.addEventListener('click',e=>{if(e.target===d)d.close()});
  });
  const access=$('#access-form');
  const link=$('input',access);
  link.oninput=()=>link.setCustomValidity('');
  access.addEventListener('submit',async e=>{
    e.preventDefault();
    const raw=link.value.trim();
    if(!raw){link.setCustomValidity('Paste your invitation link, replies link, or order code.');link.reportValidity();return}
    if(/^[a-z0-9][a-z0-9_-]{1,47}$/i.test(raw)){
      try{
        const r=await fetch('/api/resolve-link?q='+encodeURIComponent(raw));
        const j=await r.json();
        if(j.ok&&j.url){location.assign(j.url);return}
      }catch(_){}
      link.setCustomValidity('We could not find an invitation with that code.');link.reportValidity();return;
    }
    let u;
    try{u=new URL(raw,location.origin)}catch(_){link.setCustomValidity('Enter a valid invitation link, replies link, or order code.');link.reportValidity();return}
    // Resolve saved Paper Theater links on the current site after the domain change.
    const studioLink = u.origin === location.origin ||
      ['https://papertheater.up.railway.app', 'https://papertheater.studio', 'https://www.papertheater.studio'].includes(u.origin);
    const samples = {
      'aarav-meera-jaipur.heapedaphid18.chatgpt.site':'aarav-meera',
      'ananya-sharma-and-kabir-mehta-wedding-jaipur-12-december-2027.heapedaphid18.chatgpt.site':'ananya-kabir',
      'vivienne-julian.heapedaphid18.chatgpt.site':'vivienne-julian'
    };
    const slug = Object.hasOwn(samples,u.hostname) ? samples[u.hostname] :
      [...Object.values(samples),'temple-of-light','pearl-letter'].find(id=>studioLink && u.pathname.startsWith('/examples/'+id+'/'));
    if(slug){location.assign('/examples/'+slug+'/full/'+u.search+u.hash);return}
    if(studioLink && /^\/(i\/[\w-]+|replies\/[\w-]+(?:\/access)?|(?:en|es|ar|ru)\/manage\/[\w-]+(?:\/access)?)\/?$/.test(u.pathname)) location.assign(u.pathname+u.search+u.hash);
    else {link.setCustomValidity('Enter the complete invitation link, replies link, or order code from Paper Theater.');link.reportValidity()}
  });
  const form=$('#request-form');
  if(form){
    form.onsubmit=e=>{
      e.preventDefault();
      const lines=['Hello! I’d like to discuss an invitation.'];
      for(const [k,v] of new FormData(form))if(v.trim())lines.push(k+': '+v);
      window.open(form.dataset.url+'?text='+encodeURIComponent(lines.join('\n')),'_blank','noopener');
    };
    const chat=$('.concierge');
    if('IntersectionObserver' in window){
      const obstructed=new Set();
      const io=new IntersectionObserver(entries=>{
        for(const e of entries){
          if(e.isIntersecting)obstructed.add(e.target);else obstructed.delete(e.target);
        }
        chat.hidden=obstructed.size>0;
      });
      for(const target of all('#request,.showcase .player,.showcase .expand-demo,.zoom-arrow'))io.observe(target);
    }
  }
  const gallery=$('#invitations');
  if(!gallery)return;
  const modes=all('[data-mode]');
  function mode(name){
    if(!modes.length)return;
    const cards=name==='greeting-cards';
    gallery.hidden=cards;
    $('#greeting-cards').hidden=!cards;
    choose('[data-mode]',modes[Number(cards)]);
  }
  modes.forEach(b=>b.onclick=()=>mode(b.dataset.mode));
  all('.greeting').forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'));
  const styles={'aarav-meera':1,'ananya-kabir':2,'vivienne-julian':4,'temple-of-light':1,
    'ivory-plume':1,'crimson-seal':2,'silver-script':3,'ribbon-box':2,'rosewood-lace':2,
    'midnight-masque':4,'pearl-letter':1,'starlit-garden':4,'marigold-vows':1,
    'velvet-keyhole':2,'candle-glow':1,'blush-fifteen':2,'azure-lake':3,'golden-hour':4
  };
  const cards=all('#mag .mag-card');
  let event='all',style=0;
  function refresh(){
    const hits=cards.filter(c=>(event==='all'||c.dataset.occ===event)&&(!style||styles[c.dataset.slug]===style));
    cards.forEach(c=>c.hidden=!hits.includes(c));
    $('.results').textContent=hits.length+(hits.length===1?' design':' designs')+' to make your own';
  }
  function setEvent(value){
    event=value;
    choose('[data-f]',all('[data-f]').find(b=>b.dataset.f===event));
    
    refresh();
  }
  all('[data-event]').forEach(a=>a.onclick=()=>{
    mode('invitations');style=0;choose('[data-style]',$('[data-style="0"]'));setEvent(a.dataset.event);
  });
  all('[data-f]').forEach(b=>b.onclick=()=>setEvent(b.dataset.f));
  all('[data-style]').forEach(b=>b.onclick=()=>{
    style=Number(b.dataset.style);choose('[data-style]',b);refresh();
  });
  mode(new URLSearchParams(location.search).get('design'));
  all('a[href$="#catalog"]').forEach(a=>a.addEventListener('click',()=>{
    mode(new URL(a.href).searchParams.get('design'));
  }));
  matchMedia('(min-width:740px)').addEventListener('change',refresh);
  refresh();
})();
