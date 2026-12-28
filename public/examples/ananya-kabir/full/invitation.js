const EVENT={start:'2027-12-12T17:30:00',end:'2027-12-12T23:59:00',title:'Ananya & Kabir | Shubh Vivah',place:'Rambagh Palace, Bhawani Singh Road, Jaipur, Rajasthan 302005, India',namesAt:2.2};
(function(){
  var H=document.documentElement, q=new URLSearchParams(location.search);
  var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var clamp=function(v){return Math.max(0,Math.min(1,v));};
  function buzz(ms){ try{navigator.vibrate&&navigator.vibrate(ms);}catch(e){} }

  const guest=(q.get('g')||'').trim().slice(0,60);
  let isHi=false;
  const t=(en,translation)=>isHi?(translation||hindi[en]||en):en;
  const music=document.getElementById('music'), sound=document.getElementById('sound');
  let wantsMusic=true, listening=false;
  function refreshSound(){
    const active=!music.paused && !music.muted;
    const label=active?t('Mute music','संगीत बंद करें'):t('Play music','संगीत चलाएँ');
    sound.dataset.playing=String(active);
    sound.setAttribute('aria-label',label);
    sound.title=label;
  }
  function playMusic(){
    if(!wantsMusic || listening || !music.paused)return;
    const pending=music.play();
    if(pending)pending.catch(refreshSound);
  }
  for(const event of ['play','playing','pause','error','volumechange'])music.addEventListener(event,refreshSound);
  sound.addEventListener('click',()=>{
    wantsMusic=music.paused || music.muted;
    if(wantsMusic){
      music.muted=false;
      playMusic();
    }else{
      music.autoplay=false;
      music.pause();
    }
    refreshSound();
  });
  // Mobile browsers may require a gesture before allowing audible playback.
  function unlockMusic(event){
    if(event.target.closest('#sound,#mic') || event.repeat)return;
    playMusic();
  }
  for(const type of ['click','touchend','keydown'])document.addEventListener(type,unlockMusic,{capture:true,passive:true});
  /* ===== 0 · заставка ===== */
  var intro=document.getElementById('intro'), film=document.getElementById('film'), meter=document.getElementById('meter'), cv=document.getElementById('anim');
  var micBtn=document.getElementById('mic'), micT=document.getElementById('micT'), opened=false, named=false, blow=0, vidReady=false, mode='', autoOK=null;
  var VID='media/film-ruby2.mp4';
  film.muted=true; film.defaultMuted=true; film.setAttribute('muted',''); // Prefer the native H.264 film. Some embedded browsers only decode VP9.
  const connection=navigator.connection;
  const conserve=connection && (connection.saveData || /2g|3g/.test(connection.effectiveType) || (connection.downlink && connection.downlink < 5));
  const hd='media/dance-hd.mp4';
  const useHD=!conserve && !!film.canPlayType('video/mp4; codecs="avc1.640028"');
  if(conserve) film.preload='none';
  film.src=useHD?hd:(!film.canPlayType('video/mp4; codecs="avc1.64001f"') &&
    film.canPlayType('video/webm; codecs="vp9"')) ? 'media/dance.webm' : VID;
  film.addEventListener('canplaythrough',function(){ if(!vidReady){ vidReady=true; plan(); } });
  /* прогрев: сразу запускаем и останавливаем видео без звука. Так iPhone скачивает его заранее,
     а мы узнаём, разрешит ли телефон запуск без касания (в энергосбережении не разрешает) */
  if(!conserve) try{ var wp=film.play(); if(wp&&wp.then)wp.then(function(){ autoOK=true; if(!opened){ film.pause(); try{film.currentTime=0;}catch(e){} } vidReady=true; plan(); },
    function(e){ if(e&&e.name==='NotAllowedError'){ autoOK=false; prepDecode(); vidReady=true; plan(); } }); }catch(e){}

  /* ===== запасной показ для выдоха без касания: ролик раскодирует видеодекодер телефона,
     кадры рисуются на canvas в полном качестве. Это не запуск видео, поэтому энергосбережение его не блокирует ===== */
  var DEC=null;
  function prepDecode(){ if(DEC||!window.VideoDecoder||!window.fetch)return DEC;
    DEC=Promise.all([fetch(VID).then(function(r){ return r.arrayBuffer(); }),fetch('media/film-ruby2.json').then(function(r){ return r.json(); })])
      .then(function(x){ var m=x[1], d=atob(m.desc), desc=new Uint8Array(d.length); for(var i=0;i<d.length;i++)desc[i]=d.charCodeAt(i);
        var cfg={codec:m.codec,codedWidth:m.w,codedHeight:m.h,description:desc};
        return VideoDecoder.isConfigSupported(cfg).then(function(r){ if(!r.supported)throw 0; return {buf:new Uint8Array(x[0]),m:m,cfg:cfg}; }); });
    DEC.catch(function(){}); return DEC; }
  function playDecoded(){ if(mode==='dec'||named)return; mode='dec'; try{film.pause();}catch(e){}
    var p=prepDecode(); if(!p){ stillEnd(); return; }
    p.then(function(D){ if(named)return;
      var r=cv.getBoundingClientRect(), dpr=Math.min(2,devicePixelRatio||1), W=cv.width=Math.round(r.width*dpr), Hc=cv.height=Math.round(r.height*dpr), g=cv.getContext('2d');
      var sc=Math.max(W/D.m.w,Hc/D.m.h), dw=D.m.w*sc, dh=D.m.h*sc, dx=(W-dw)/2, dy=(Hc-dh)/2;
      var F=D.m.f, q=[], i=0, t0=0, last=F[F.length-1][2], shown=false, done=false;
      var dec=new VideoDecoder({output:function(fr){ q.push(fr); },error:function(){ if(!done){ done=true; stillEnd(); } }});
      dec.configure(D.cfg);
      function feed(){ while(i<F.length&&q.length+dec.decodeQueueSize<12){ var f=F[i++]; dec.decode(new EncodedVideoChunk({type:f[3]?'key':'delta',timestamp:f[2],data:D.buf.subarray(f[0],f[0]+f[1])})); } if(i>=F.length)dec.flush().catch(function(){}); }
      feed();
      (function step(now){ if(done)return;
        if(mode!=='dec'){done=true; q.forEach(function(f){f.close()}); dec.close(); return;}
        if(!t0&&q.length){ t0=now; intro.classList.add('is-seq','is-playing'); }
        if(t0){ var t=(now-t0)*1000, fr=null;
          while(q.length&&q[0].timestamp<=t){ if(fr)fr.close(); fr=q.shift(); }
          if(fr){ g.drawImage(fr,dx,dy,dw,dh); fr.close(); }
          if(t>=EVENT.namesAt*1e6)showNames();
          if(t>last+40000&&i>=F.length&&!q.length){ done=true; intro.classList.add('is-still'); showNames(); try{dec.close();}catch(e){} return; } }
        feed(); requestAnimationFrame(step); })(performance.now());
    },function(){ stillEnd(); });
    setTimeout(function(){ if(!named)stillEnd(); },9000);
  }

  function setBlow(v){ blow=v; meter.style.setProperty('--blow',v.toFixed(3)); }
  /* открыть: касание всегда запускает видео; выдох и автозапуск запускают видео, если телефон разрешает, иначе раскодированный показ */
  function open(byTap){ if(opened)return; opened=true; clearTimeout(autoT); buzz([20,30,40]); stopMic(); setBlow(0);
    listening=false; playMusic();
    micBtn.disabled=true; intro.classList.add('is-go'); intro.removeAttribute('role'); intro.removeAttribute('tabindex'); intro.setAttribute('aria-label',t('Ananya and Kabir'));
    if(!byTap&&autoOK===false){ playDecoded(); return; }
    mode='video'; try{film.currentTime=0;}catch(e){}
    try { film.play()?.catch(playDecoded); } catch { playDecoded(); }
    /* видео так и не двинулось: без касания переходим на раскодированный показ, после касания показываем финальный кадр */
    setTimeout(function(){ if(mode==='video'&&!named&&film.currentTime<.05){ if(byTap&&film.readyState<2)return; try{film.pause();}catch(e){} playDecoded(); } },4000);
    setTimeout(function(){ if(!named&&mode==='video'&&film.currentTime<.3)playDecoded(); },10000);
  }
  function stillEnd(){ if(named)return; mode='still'; try{film.pause();}catch(e){} intro.classList.add('is-still','is-playing'); showNames(); }
  function showNames(){ if(named)return; named=true; intro.classList.add('is-names'); H.classList.remove('is-intro'); dockSync(); }
  film.addEventListener('playing',function(){ if(mode==='video')intro.classList.add('is-playing'); });
  film.addEventListener('timeupdate',function(){ if(mode==='video'&&film.currentTime>=EVENT.namesAt)showNames(); });
  film.addEventListener('ended',function(){ if(mode==='video')showNames(); });
  film.addEventListener('error',function(){
    if(film.getAttribute('src')===hd && !named){
      film.src=VID;
      if(opened && mode==='video')film.play().catch(playDecoded);
    }else if(opened && mode==='video')playDecoded();
  });
  function tapOpen(e){ if(opened||e.target.closest('.mic'))return; open(true); }
  intro.addEventListener('click',tapOpen); intro.addEventListener('touchend',tapOpen);
  intro.addEventListener('keydown',function(e){ if(e.target===intro&&!opened&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); open(true); } });

  /* Optional breath activation. Only the sound level is used locally. */
  var AC=window.AudioContext||window.webkitAudioContext, actx=null, an=null, stream=null, buf=null, micOn=false, micWait=false, needTap=false, calib=[], floor=.01, last=0, autoT=0;
  var canMic=!!(AC&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)&&!still;
  function plan(){ if(conserve||opened||micWait||!vidReady)return; clearTimeout(autoT); autoT=setTimeout(function(){ open(false); },micOn?8000:needTap?6000:3000); }
  function stopMic(){ micOn=false; try{ stream&&stream.getTracks().forEach(function(t){t.stop();}); }catch(e){} try{ actx&&actx.close(); }catch(e){} stream=null; actx=null; }
  function noMic(){ micWait=false; stopMic(); canMic=false; if(opened)return; listening=false; micBtn.hidden=true; document.getElementById('introBlow').textContent=t('Touch the glitter'); document.getElementById('introOr').textContent=t('and watch it fall away'); plan(); }
  function begin(){ if(micOn||opened)return; micOn=true; micWait=false; needTap=false; intro.classList.add('is-mic'); document.getElementById('introOr').textContent=t('one gentle breath is enough'); last=performance.now(); requestAnimationFrame(sense); plan(); }
  function startMic(){
    if(micOn||micWait||opened)return;
    if(!canMic){ noMic(); return; }
    if(!actx){ try{ actx=new AC(); }catch(e){ noMic(); return; } }
    if(actx.state!=='running'){ try{ actx.resume(); }catch(e){} }
    var ready=function(){ if(!actx)return; if(actx.state==='running'){ begin(); return; }
      actx.resume().then(function(){ if(actx&&actx.state==='running')begin(); },function(){});
      /* iPhone не даёт слушать без касания: одна кнопка, потом можно дуть */
      setTimeout(function(){ if(!micOn&&!opened){ micWait=false; needTap=true; micBtn.hidden=false; micT.textContent=t('Tap here, then blow'); plan(); } },700); };
    if(stream){ ready(); return; }
    micWait=true;
    navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}).then(function(s){
      if(opened||!actx){ s.getTracks().forEach(function(t){t.stop();}); return; }
 stream=s; var src=actx.createMediaStreamSource(s); an=actx.createAnalyser(); an.fftSize=1024; an.smoothingTimeConstant=.3; src.connect(an); buf=new Uint8Array(an.fftSize);
      ready();
    }).catch(function(e){ noMic(); });
  }
  micBtn.hidden=true;
  micBtn.addEventListener('click',function(e){
    e.stopPropagation(); clearTimeout(autoT);
    // Keep the orchestral track from triggering the breath sensor.
    listening=true; music.autoplay=false; music.pause(); startMic();
  });
  var fb=null, base=null, nb=0;
  function sense(now){ if(!micOn||opened||!an)return;
    var dt=Math.min(.1,(now-last)/1000); last=now;
    an.getByteTimeDomainData(buf); var s=0; for(var i=0;i<buf.length;i++){ var v=(buf[i]-128)/128; s+=v*v; } var rms=Math.sqrt(s/buf.length);
    if(!fb){ fb=new Float32Array(an.frequencyBinCount); base=new Float32Array(fb.length); }
    an.getFloatFrequencyData(fb); var B=Math.min(fb.length,Math.round(4500/(actx.sampleRate/2)*fb.length)), sc=0;
    for(var k=1;k<B;k++){ var db=Math.max(-140,isFinite(fb[k])?fb[k]:-140); if(nb<12)base[k]=(base[k]*nb+db)/(nb+1); else sc+=Math.max(0,db-base[k]); }
    /* первые доли секунды слушаем тишину комнаты */
    if(nb<12){ nb++; calib.push(rms); floor=calib.slice().sort(function(a,b){return a-b;})[calib.length>>1]; requestAnimationFrame(sense); return; }
    sc/=Math.max(1,B-1);
    var thr=Math.max(.012,floor*2.2), on=sc>7||rms>thr;
    /* тишина медленно подстраивается, пока гость не дует */
    if(sc<3)for(k=1;k<B;k++){ var d2=Math.max(-140,isFinite(fb[k])?fb[k]:-140); base[k]=base[k]*.97+d2*.03; }
    setBlow(clamp(blow+(on?dt/.15:-dt*.8)));
    if(blow>=1)open(false); else requestAnimationFrame(sense);
  }
  // Keep the film accessible without a microphone permission prompt.
  var policy = document.permissionsPolicy || document.featurePolicy;
  if(policy && policy.allowsFeature && !policy.allowsFeature('microphone')) canMic=false;
  if(canMic){
    micBtn.hidden=false;
    if(navigator.permissions && navigator.permissions.query){
      navigator.permissions.query({name:'microphone'}).then(function(p){
        if(p.state==='denied' && !opened && !micWait) noMic();
      }).catch(function(){});
    }
  } else noMic();
  /* видео так и не сообщило о готовности: всё равно планируем автозапуск */
  setTimeout(function(){ if(!vidReady){ vidReady=true; plan(); } },6000);

  /* ===== появление при прокрутке ===== */
  var rv=[].slice.call(document.querySelectorAll('.rv'));
  if(still||!('IntersectionObserver' in window)){ rv.forEach(function(el){el.classList.add('is-in');}); }
  else{ var rio=new IntersectionObserver(function(es){es.forEach(function(e){ if(e.isIntersecting){e.target.classList.add('is-in'); rio.unobserve(e.target);} });},{rootMargin:'0px 0px -10% 0px'});
    rv.forEach(function(el){rio.observe(el);}); }

  /* ===== 2 · письмо поднимается из конверта ===== */
  var env=document.getElementById('env'), note=document.getElementById('note'), risen=false;
  /* сверху оставляем место под поднятое письмо; низ письма всегда в кармане за передними клапанами */
  function envLayout(){ var eh=env.offsetHeight, nh=note.offsetHeight, top=eh*.12, lift=Math.max(0,top+nh-eh*.56);
    env.style.marginTop=Math.max(0,lift-top+40)+'px';
    note.style.setProperty('--rise',(risen?-lift:0)+'px'); if(!risen)note.style.setProperty('--cut',Math.max(0,top+nh-eh+16)+'px'); }
  /* пока письмо едет, нижний край обрезаем по краю конверта */
  function rise(){ if(risen)return; risen=true; envLayout(); var t0=performance.now();
    (function loop(n){ var er=env.getBoundingClientRect(), nr=note.getBoundingClientRect(); note.style.setProperty('--cut',Math.max(0,nr.bottom-er.bottom+16)+'px'); if(n-t0<2800)requestAnimationFrame(loop); })(t0); }
  envLayout(); addEventListener('resize',envLayout); if(document.fonts)document.fonts.ready.then(envLayout);
  if(still||!('IntersectionObserver' in window))rise();
  else new IntersectionObserver(function(es,o){ if(es[0].isIntersecting){ rise(); o.disconnect(); } },{threshold:.6}).observe(env);

  /* ===== 3 · перекидной календарь: четыре листа до июня, чтобы прокрутка была короткой ===== */
  var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var W0=new Date(EVENT.start), wy=W0.getFullYear(), wm=W0.getMonth(), wd=W0.getDate(), list=[];
  for(var k=4;k>=0;k--){ var dd=new Date(wy,wm-k,1); list.push([dd.getFullYear(),dd.getMonth()]); }
  function grid(y,m){ var h='<b>M</b><b>T</b><b>W</b><b>T</b><b>F</b><b>S</b><b>S</b>', lead=(new Date(y,m,1).getDay()+6)%7, n=new Date(y,m+1,0).getDate();
    for(var i=0;i<lead;i++)h+='<span></span>';
    for(var d=1;d<=n;d++){ var wkd=(lead+d-1)%7, me=(y===wy&&m===wm&&d===wd);
      h+='<span class="'+(me?'day':(wkd>4?'is-we':''))+'">'+d+(me?'<svg class="ring" viewBox="0 0 100 80"><path pathLength="1" d="M60 10C38 4 12 14 10 38s22 36 46 34 38-16 34-36S66 2 40 12"/></svg>':'')+'</span>'; }
    return h; }
  var pagesEl=document.getElementById('pages'), N=list.length;
  pagesEl.innerHTML=list.map(function(it,i){ return '<div class="pg" style="z-index:'+(50-i)+'"><div class="pg__f"><p class="pg__m">'+MONTHS[it[1]]+'</p><p class="pg__y">'+it[0]+'</p><div class="pg__g">'+grid(it[0],it[1])+'</div></div><div class="pg__b"></div></div>'; }).join('');
  var pgs=[].slice.call(pagesEl.children), dsec=document.getElementById('date'), dstage=document.getElementById('dstage'), desk=document.getElementById('desk'), landed=false;
  dsec.style.setProperty('--n',N-1);
  function ease(x){ return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2; }
  function calTick(){
    var r=dsec.getBoundingClientRect(), span=r.height-innerHeight, p=still?1:clamp(-r.top/Math.max(1,span));
    var flips=N-1, f=clamp(p/.8)*flips;
    pgs.forEach(function(pg,i){ if(i>=flips)return;
      var l=ease(clamp(f-i)); pg.style.setProperty('--a',(-l*178).toFixed(2)); pg.style.setProperty('--o',l>.42?Math.max(0,1-(l-.42)/.2).toFixed(3):1); pg.style.visibility=l>.62?'hidden':'';
      var nx=pgs[i+1]; if(nx)nx.firstChild.style.setProperty('--sh',(Math.sin(l*Math.PI)*.3).toFixed(3)); });
    var L=p>.84;
    if(L!==landed){ landed=L; desk.classList.toggle('is-landed',L); dstage.classList.toggle('is-landed',L); if(L)buzz(20); }
  }
  addEventListener('scroll',function(){requestAnimationFrame(calTick);},{passive:true}); addEventListener('resize',calTick); calTick();

  /* ===== 4 · вечер: нить прорисовывается по прокрутке ===== */
  var eve=document.getElementById('eve'), lis=[].slice.call(eve.querySelectorAll('li')), plSm=0, plT=0, plRaf=0;
  function eveDraw(){ plSm+=(plT-plSm)*.1; if(Math.abs(plT-plSm)<.001)plSm=plT; eve.style.setProperty('--pl',plSm.toFixed(4));
    lis.forEach(function(li,k){ li.classList.toggle('is-lit',plSm>=(k+.2)/lis.length-.05); });
    plRaf=plSm!==plT?requestAnimationFrame(eveDraw):0; }
  function eveTick(){ if(still)plT=1; else{ var r=eve.getBoundingClientRect(); plT=clamp((innerHeight*.65-r.top)/r.height); } if(!plRaf)plRaf=requestAnimationFrame(eveDraw); }
  addEventListener('scroll',eveTick,{passive:true}); eveTick();

  /* ===== 6 · дресс-код: нажатие на цвет ===== */
  var swName=document.getElementById('swName'), swBase=swName.textContent;
  document.getElementById('sw').addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b)return;
    var on=b.getAttribute('aria-pressed')!=='true';
    this.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed','false');});
    b.setAttribute('aria-pressed',on?'true':'false'); syncSwatch(); buzz(10); });

  /* ===== карта, маршрут, календарь ===== */
  var mq=encodeURIComponent(EVENT.map||EVENT.place), mapEl=document.getElementById('map');
  mapEl.addEventListener('load',function(){ if(mapEl.src.indexOf('google')>-1)mapEl.classList.add('is-ready'); });
  function loadMap(){ if(mapEl.dataset.on)return; mapEl.dataset.on=1; mapEl.src='https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s'+mq+'!6i13'; }
  if('IntersectionObserver' in window)new IntersectionObserver(function(es,o){ if(es[0].isIntersecting){loadMap(); o.disconnect();} },{rootMargin:'1200px 0px'}).observe(mapEl); else loadMap();
  document.getElementById('route').href='https://www.google.com/maps/dir/?api=1&destination='+mq;
  var isApple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), gd=function(d){return d.replace(/[-:]/g,'').slice(0,15);};
  var gUrl='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(EVENT.title)+'&dates='+gd(EVENT.start)+'/'+gd(EVENT.end)+
    '&ctz=Asia%2FKolkata&location='+encodeURIComponent(EVENT.place)+'&details='+encodeURIComponent('Our wedding invitation: '+document.querySelector('link[rel=canonical]').href);
  document.getElementById('calAdd').addEventListener('click',function(){ if(isApple)location.href='wedding.ics'; else window.open(gUrl,'_blank','noopener'); });

  /* ===== таймер ===== */
  var tEv=new Date(EVENT.start+'+05:30').getTime(), cells={};
  document.querySelectorAll('[data-cd]').forEach(function(b){cells[b.dataset.cd]=b;});
  function cdTick(){ var s=Math.max(0,Math.floor((tEv-Date.now())/1000)); cells.d.textContent=Math.floor(s/86400); cells.h.textContent=Math.floor(s%86400/3600); cells.m.textContent=Math.floor(s%3600/60); }
  cdTick(); setInterval(cdTick,15000);

  /* ===== анкета ===== */
  var box=document.getElementById('rsvpBox'), form=document.getElementById('form');
  function field(id,bad){document.getElementById(id+'Err').hidden=!bad;}
  form.addEventListener('change',function(e){ if(e.target.name==='come'){ box.dataset.come=e.target.value; field('come',false); } });
  form.name.addEventListener('input',function(){ if(form.name.value.trim()){ field('gName',false); form.name.setAttribute('aria-invalid','false'); } });
  form.addEventListener('submit',function(e){ e.preventDefault();
    var name=form.name.value.trim(), come=(form.querySelector('[name=come]:checked')||{}).value;
    form.name.setAttribute('aria-invalid',name?'false':'true'); field('gName',!name); field('come',!come);
    if(!name){form.name.focus();return;} if(!come){form.querySelector('[name=come]').focus();return;}
    var data={name:name,come:come,at:new Date().toISOString()};
    new FormData(form).forEach(function(v,k){ if(k==='name'||k==='come'||!v)return; data[k]=data[k]?[].concat(data[k],v):v; });
    response=data; box.classList.add('is-sent'); renderReply(); dockSync(); document.getElementById('done').focus(); });
  document.getElementById('again').onclick=function(){ response=null; box.classList.remove('is-sent'); renderReply(); dockSync(); form.name.focus(); };
  /* ===== плавающая кнопка ответа: прячется над календарём и анкетой ===== */
  var dock=document.getElementById('dock'), rsvp=document.getElementById('rsvp'), rsvpVis=false;
  function dockSync(){ var past=intro.getBoundingClientRect().bottom<innerHeight*.3, dr=dsec.getBoundingClientRect(), lr=document.getElementById('letter').getBoundingClientRect(), inDate=(dr.top<innerHeight&&dr.bottom>0)||(lr.top<innerHeight&&lr.bottom>0);
    dock.classList.toggle('is-on',named&&past&&!rsvpVis&&!inDate&&!box.classList.contains('is-sent')); }
  addEventListener('scroll',function(){requestAnimationFrame(dockSync);},{passive:true});
  if('IntersectionObserver' in window)new IntersectionObserver(function(es){ rsvpVis=es[0].isIntersecting; dockSync(); }).observe(rsvp);
  const el=id=>document.getElementById(id);
  const baseURL=document.querySelector('link[rel=canonical]').href;
  const wa=message=>'https://wa.me/?text='+encodeURIComponent(message);
  const textNodes=[],attributes=[];
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walk.nextNode()){
    const node=walk.currentNode, en=node.data.trim();
    if(Object.hasOwn(hindi,en))textNodes.push({node,en,value:node.data});
  }
  for(const item of document.querySelectorAll('[placeholder],[aria-label],img[alt],iframe[title]')){
    for(const attr of ['placeholder','aria-label','alt','title']){
      const value=item.getAttribute(attr);
      if(value && hindi[value])attributes.push({item,attr,value});
    }
  }
  const langButton=el('language');
  const family='Ananya Sharma & Kabir Mehta';
  let response=null;
  function syncSwatch(){
    const swatch=document.querySelector('#sw button[aria-pressed=true]');
    swName.textContent=swatch?t(swatch.dataset.n)+' · '+t('Our colours'):t(swBase);
  }
  function renderReply(){
    const header=box.querySelector('.t');
    if(!response){header.textContent=t('Will you join us?');return;}
    const {name,come,plus,menu,drink,food,song,msg}=response;
    header.textContent=t('Your reply','आपका जवाब');
    const yes=come==='yes';
    el('ticket').hidden=!yes;
    el('tkName').textContent=name;
    el('tkPlus').textContent=plus?t('With ','साथ में ')+plus:'';
    const lines=[t('*Ananya & Kabir · Wedding reply*','*अनन्या और कबीर · विवाह का जवाब*'),name,t({yes:'Yes, with pleasure',no:'Sadly, I can’t attend',later:'I’ll confirm later'}[come])];
    if(yes){
      if(plus)lines.push(t('Joining me')+' — '+plus);
      if(menu)lines.push(t('Meal preference')+' — '+t(menu));
      if(food)lines.push(t('Allergies or dietary needs')+' — '+food);
      if(drink)lines.push(t('Drinks','पेय')+' — '+[drink].flat().map(x=>t(x)).join(', '));
      if(song)lines.push(t('Your favourite baraat song')+' — '+song);
    }
    if(msg)lines.push(msg);
    el('send').href=wa(lines.join('\n'));
  }
  function renderLanguage(){
    H.lang=isHi?'hi':'en';
    refreshSound();
    document.title=t(family+' | शुभ विवाह · Jaipur 2027','अनन्या शर्मा संग कबीर मेहता | शुभ विवाह · जयपुर 2027');
    langButton.lang=isHi?'en':'hi';
    langButton.textContent=isHi?'English':'हिन्दी';
    for(const {node,en,value} of textNodes)node.data=value.replace(en,t(en));
    for(const {item,attr,value} of attributes)item.setAttribute(attr,t(value));
    if(opened)intro.setAttribute('aria-label',t('Ananya and Kabir'));
    if(guest){
      el('introFor').textContent=guest+t(', your invitation awaits',', आपके लिए निमंत्रण');
      el('heroFor').textContent=t('Dear ','प्रिय ')+guest;
      el('dear').textContent=t('Dear ','प्रिय ')+guest;
    }
    if(!canMic){
      el('introBlow').textContent=t('Touch the glitter');
      el('introOr').textContent=t('and watch it fall away');
    }else if(micOn)el('introOr').textContent=t('one gentle breath is enough');
    micT.textContent=t('Tap here, then blow');
    document.querySelectorAll('.pg__g b').forEach((day,i)=>day.textContent=(isHi?['सो','मं','बु','गु','शु','श','र']:['M','T','W','T','F','S','S'])[i%7]);
    document.querySelectorAll('.eve time small').forEach((a,i)=>a.textContent=isHi?(i<3?'शाम':'रात'):'PM');
    el('share').href=wa(t('*Ananya Sharma & Kabir Mehta*\nWedding invitation · 12 December 2027\nRambagh Palace, Jaipur · 5:30 pm\n\nJoin us for the baraat and bless us as we take our seven vows.\n\n'+baseURL,
      '*अनन्या शर्मा संग कबीर मेहता*\nशुभ विवाह · 12 दिसंबर 2027\nरामबाग पैलेस, जयपुर · शाम 5:30 बजे\n\nहमारे विवाह में सपरिवार पधारें और हमें अपना आशीर्वाद दें।\n\n'+baseURL+'?lang=hi'));
    syncSwatch(); renderReply();
    function fit(){envLayout();calTick();eveTick();dockSync()}
    fit(); if(document.fonts)document.fonts.ready.then(fit);
  }
  if(guest)el('gName').value=guest;
  let saved='';
  try{saved=localStorage.getItem('jaipur-language')}catch(e){}
  isHi=(q.get('lang')||saved)==='hi';
  langButton.onclick=()=>{
    isHi=!isHi;
    try{localStorage.setItem('jaipur-language',isHi?'hi':'en')}catch(e){}
    if(location.protocol.startsWith('http')){
      const url=new URL(location.href);url.searchParams.set('lang',isHi?'hi':'en');history.replaceState(null,'',url);
    }
    renderLanguage();
  };
  renderLanguage();

})();
