(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── Toast utility ──
  let toastEl = null, toastTimer = 0;
  window.sealedToast = (msg) => {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2400);
  };

  // ── Split-word headings ──
  document.querySelectorAll('[data-split]').forEach((el) => {
    if (el.dataset.splitReady) return;
    el.dataset.splitReady = '1';
    const text = (el.textContent || '').trim();
    if (!text) return;
    const words = text.split(/\s+/);
    el.textContent = '';
    words.forEach((word, idx) => {
      const outer = document.createElement('span');
      outer.className = 'w';
      const inner = document.createElement('span');
      inner.style.setProperty('--wi', String(idx));
      inner.textContent = word;
      outer.appendChild(inner);
      el.appendChild(outer);
      if (idx < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  // ── Scroll reveal observer ──
  const targets = document.querySelectorAll('.reveal, .split, .step');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      }
    }, { threshold: 0, rootMargin: '0px 0px 100px 0px' });
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach((el) => el.classList.add('in'));
  }

  // ── Sticky nav & mobile menu ──
  const nav = document.getElementById('nav');
  const burger = document.getElementById('burger');
  const mmenu = document.getElementById('mmenu');
  const closeMenu = () => {
    if (!burger || !mmenu) return;
    burger.setAttribute('aria-expanded', 'false');
    mmenu.inert=true;
    mmenu.classList.remove('open');
    setTimeout(() => { if (burger.getAttribute('aria-expanded') === 'false') mmenu.hidden = true; }, 450);
  };
  if (burger && mmenu) {
    burger.addEventListener('click', () => {
      const open = burger.getAttribute('aria-expanded') === 'true';
      if (open) closeMenu();
      else {
        mmenu.hidden = false;
        mmenu.inert = false;
        requestAnimationFrame(() => {
          burger.setAttribute('aria-expanded', 'true');
          mmenu.classList.add('open');
        });
      }
    });
    document.addEventListener('click',e=>{if(!nav.contains(e.target)&&mmenu.classList.contains('open'))closeMenu()});
    mmenu.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
  }

  // Allow touch and keyboard activation without intercepting scroll gestures.
  const sparkle = (anchor, count=14) => {
    if (reduced) return;
    const rect=anchor.getBoundingClientRect();
    for (let n=0; n<count; n++) {
      const particle=document.createElement('i');
      particle.className='spark';
      particle.setAttribute('aria-hidden','true');
      const a=(2*Math.PI/count)*(n+Math.random()*.52);
      const dist=(.6+Math.random()*.65)*Math.min(180,innerWidth*.32);
      const x=Math.cos(a)*dist, y=Math.sin(a)*dist;
      particle.style.left=(rect.left+rect.width/2-7)+'px';
      particle.style.top=(rect.top+rect.height/2-8)+'px';
      document.body.append(particle);
      const anim=particle.animate([
        {transform:'scale(.1)',opacity:0},
        {transform:'translate('+x*.6+'px,'+(y*.6-18)+'px) rotate(60deg)',opacity:1,offset:.32},
        {transform:'translate('+x+'px,'+(y+26)+'px) rotate(165deg) scale(.1)',opacity:0}
      ],{duration:600+450*Math.random(),easing:'ease-out'});
      anim.onfinish=()=>particle.remove();
    }
  };
  // A hidden burst of foil on the signature, and a press wave at the point of contact.
  document.querySelector('.page-home .nav .brand')?.addEventListener('click',e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button!==0 || scrollY>5 || location.hash) return;
    e.preventDefault();
    sparkle(e.currentTarget,18);
  });
  if(!reduced) document.addEventListener('click',e=>{
    const target=e.target.closest('.btn,.tbtn');
    if(!target)return;
    const r=target.getBoundingClientRect();
    const wave=document.createElement('span');
    wave.setAttribute('aria-hidden','true');
    const size=Math.max(r.width,r.height)*2;
    Object.assign(wave.style,{position:'absolute',pointerEvents:'none',borderRadius:'50%',background:'#eacc9577',
      width:size+'px',height:size+'px',left:((e.detail?e.clientX-r.left:r.width/2)-size/2)+'px',
      top:((e.detail?e.clientY-r.top:r.height/2)-size/2)+'px'});
    target.append(wave);
    wave.animate([{transform:'scale(0)'},{transform:'scale(1)',opacity:0}],{duration:610,easing:'ease-out'}).onfinish=()=>wave.remove();
  });

  // One playback policy across the showroom, catalogue, order and expanded view.
  // A pause chosen by the visitor survives scrolling, tab changes and closing a preview.
  const network = navigator.connection;
  const conserve = network?.saveData || /^(slow-2g|2g|3g)$/.test(network?.effectiveType);
  const films = new Map();
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const player = films.get(entry.target);
      if (!player) continue;
      player.visible = entry.isIntersecting && entry.intersectionRatio >= 0.1;
      player.sync();
    }
  }, { threshold: [0, 0.1] });

  function watchFilm(video, button, expanded = false) {
    const card = button?.classList.contains('film-toggle');
    const sources = [...video.querySelectorAll('source')];
    let wanted = !reduced && !conserve;
    let generation = 0;
    let timer, retry = false, alternate = false;
    video.defaultMuted = video.muted = true;
    video.playsInline = video.loop = true;

    const player = {
      visible: expanded || !observer,
      eligible: () => player.visible && !document.hidden &&
        (expanded === !!document.querySelector('#expBackdrop.open')),
      sync() {
        if (wanted && player.eligible()) {
          if (video.paused) start();
        } else {
          ++generation;
          clearTimeout(timer);
          video.pause();
          label(false);
        }
      }
    };
    function label(playing) {
      if (!button) return;
      const action = playing ? 'Pause' : retry ? 'Retry' : 'Play';
      if (card) {
        button.toggleAttribute('data-playing', playing);
        button.setAttribute('aria-label', action + ' preview for ' + button.dataset.name);
      } else {
        button.textContent = action + ' opening';
      }
    }
    function watchBuffer() {
      clearTimeout(timer);
      if (wanted && player.eligible()) timer = setTimeout(recover, 12000);
    }
    function recover() {
      if (!wanted || !player.eligible() || !films.has(video)) return;
      clearTimeout(timer);
      ++generation;
      const current = video.currentSrc || sources[0]?.src;
      const fallback = sources.find(s => s.src !== current && video.canPlayType(s.type));
      if (!alternate && fallback) {
        alternate = true;
        video.src = fallback.src;
        // Reset the previous decoder error synchronously before attempting playback.
        video.load();
        start();
      } else {
        wanted = false;
        retry = true;
        player.sync();
      }
    }
    function start() {
      const token = ++generation;
      if (retry || video.error) {
        retry = alternate = false;
        video.removeAttribute('src');
        video.load();
      }
      video.preload = 'auto';
      watchBuffer();
      video.play().catch(error => {
        if (token !== generation) return;
        if (error.name === 'NotAllowedError') {
          // Low-power mode or autoplay policy. Wait for a real tap.
          wanted = false;
          player.sync();
        } else if (error.name !== 'AbortError') recover();
      });
    }
    function toggle() {
      wanted = video.paused;
      if (wanted) player.visible = true;
      player.sync();
    }
    video.addEventListener('playing', () => {
      if (video.paused) return;
      clearTimeout(timer);
      if (!player.eligible()) return video.pause();
      wanted = true;
      retry = false;
      label(true);
    });
    video.addEventListener('waiting', watchBuffer);
    video.addEventListener('error', recover);
    video.addEventListener('pause', () => {
      if (!video.paused) return;
      clearTimeout(timer);
      if (video.controls && player.eligible() && !video.error) wanted = false;
      label(false);
    });
    if (button) button.onclick = toggle;
    if (expanded) video.onclick = toggle;
    if (video.id === 'hero-film') video.closest('.theatre').onclick = toggle;
    films.set(video, player);
    if (observer) observer.observe(video);
    player.sync();
  }

  const hydratePoster = (video) => {
    if (video.dataset.poster) {
      video.poster = video.dataset.poster;
      delete video.dataset.poster;
    }
  };
  const posterObserver = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        hydratePoster(entry.target);
        posterObserver.unobserve(entry.target);
      }
    }
  }, { rootMargin: '400px 0px' });

  const syncFilms = () => films.forEach(player => player.sync());
  document.addEventListener('visibilitychange', syncFilms);
  window.addEventListener('pageshow', syncFilms);
  const heroFilm = document.getElementById('hero-film');
  if (heroFilm) watchFilm(heroFilm, document.querySelector('[data-play]'));
  document.querySelectorAll('video.dmedia').forEach(video => {
    if (video.dataset.poster) {
      if (posterObserver) posterObserver.observe(video);
      else hydratePoster(video);
    }
    watchFilm(video, video.closest('.mag-card').querySelector('.film-toggle'));
  });
  const startDeferredFilms = () => {
    document.querySelectorAll('.pdp-frame video').forEach(video => {
      const poster = video.getAttribute('poster');
      if (!poster) return watchFilm(video);
      const img = new Image();
      let started = false;
      const go = () => { if (!started) { started = true; requestAnimationFrame(() => watchFilm(video)); } };
      img.onload = img.onerror = go;
      img.src = poster;
      if (img.complete) go();
      else setTimeout(go, 2500);
    });
    document.querySelectorAll('.opening-preview-media video').forEach(video => {
      const details = video.closest('details');
      if (details && !details.open) {
        details.addEventListener('toggle', () => { if (details.open) watchFilm(video); }, { once: true });
      } else {
        watchFilm(video);
      }
    });
  };
  if (document.readyState === 'complete') startDeferredFilms();
  else window.addEventListener('load', startDeferredFilms, { once: true });

  // ── Helper to smoothly auto-scroll an embedded invitation iframe ──
  const scrollPreviewIframe = (iframe) => {
    if (!iframe) return;
    try {
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument;
      if (!win || !doc) return;
      const max = Math.max(0, doc.documentElement.scrollHeight - win.innerHeight);
      const next = win.scrollY > max * 0.68 ? 0 : Math.min(max, win.scrollY + Math.round(win.innerHeight * 0.85));
      win.scrollTo({ top: next, behavior: reduced?'auto':'smooth' });
    } catch {}
  };

  document.querySelectorAll('[data-scroll-iframe]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-scroll-iframe');
      scrollPreviewIframe(document.getElementById(id));
    });
  });

  // ── Product Expansion Modal (Dual-Phone Preview: 3D Opening + Live Invitation Website) ──
  const expBackdrop = document.getElementById('expBackdrop');
  if (expBackdrop) {
    const expOpeningBox = document.getElementById('expOpeningBox');
    const expOpeningToggle = document.getElementById('expOpeningToggle');
    const expIframe = document.getElementById('expIframe');
    const expScrollBtn = document.getElementById('expScrollBtn');
    const expFullLink = document.getElementById('expFullLink');
    const expOcc = document.getElementById('expOcc');
    const expStatus = document.getElementById('expStatus');
    const expTitle = document.getElementById('expTitle');
    const expMood = document.getElementById('expMood');
    const expPrice = document.getElementById('expPrice');
    const expPrimaryCta = document.getElementById('expPrimaryCta');
    const expDetailLink = document.getElementById('expDetailLink');

    let opener;
    const behind = [...document.querySelectorAll('body > nav, body > main, body > footer')];
    const closeExpand = () => {
      if (!expBackdrop.classList.contains('open')) return;
      behind.forEach(el=>el.inert=false);
      expBackdrop.inert=true;
      opener?.focus({preventScroll:true});
      expBackdrop.classList.remove('open');
      expBackdrop.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      const vid = expOpeningBox?.querySelector('video');
      if (vid) {
        films.get(vid)?.sync();
        if (observer) observer.unobserve(vid);
        films.delete(vid);
        expOpeningToggle.onclick = null;
      }
      syncFilms();
      setTimeout(() => {
        if (!expBackdrop.classList.contains('open')) {
          expIframe.src = 'about:blank';
          expOpeningBox.replaceChildren();
        }
      }, 360);
    };

    const openExpand = (data, trigger) => {
      if (!data) return;
      if (expOcc) expOcc.textContent = data.occLabel || '';
      if (expStatus) {
        expStatus.textContent = data.statusLabel || '';
        expStatus.classList.toggle('soon', data.status === 'soon');
      }
      if (expTitle) expTitle.textContent = data.name || '';
      if (expMood) expMood.textContent = data.mood || '';
      if (expPrice) expPrice.textContent = data.priceLabel || '';
      if (expDetailLink) expDetailLink.href = data.detailUrl || '#';
      if (expFullLink) { expFullLink.hidden = !data.preview; expFullLink.href = data.demoUrl || '#'; }
      if (expIframe) expIframe.src = data.preview || (data.demoUrl || '') + (String(data.demoUrl || '').includes('?') ? '&' : '?') + 'embed=1&skip=1';

      if (expPrimaryCta) {
        expPrimaryCta.href = data.ctaUrl || '#';
        expPrimaryCta.textContent = data.ctaLabel || '';
        if (data.status === 'soon') {
          expPrimaryCta.target = '_blank';
          expPrimaryCta.rel = 'noopener';
        } else {
          expPrimaryCta.removeAttribute('target');
          expPrimaryCta.removeAttribute('rel');
        }
      }

      if (expOpeningBox) {
        expOpeningBox.replaceChildren();
        const videoSrc = data.opening || data.video || '';
        if (videoSrc) {
          const v = document.createElement('video');
          v.preload = 'none';
          for (const url of [videoSrc,data.webm].filter(Boolean)) {
            const src=document.createElement('source');
            src.src=url;
            if (data.webm) src.type = url === data.webm ? 'video/webm' : 'video/mp4';
            v.append(src);
          }
          if (data.cover) v.poster = data.cover;
          v.style.cssText = 'width:100%;height:100%;object-fit:cover';
          expOpeningBox.appendChild(v);
          expOpeningToggle.hidden = false;
          expOpeningToggle.textContent = 'Play opening';
        } else {
          const frame=document.createElement('iframe');
          frame.title=data.name+' · 3D';
          frame.src=data.demoUrl+'?embed=1';
          expOpeningBox.append(frame);
          if (expOpeningToggle) expOpeningToggle.hidden = true;
        }
      }

      opener=trigger;
      expBackdrop.inert=false;
      behind.forEach(el=>el.inert=true);
      expBackdrop.querySelector('.exp-modal').scrollTop=0;
      
      expBackdrop.classList.add('open');
      expBackdrop.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      syncFilms();
      // Start within the original click so mobile browsers can use its user activation.
      const film = expOpeningBox?.querySelector('video');
      if (film) watchFilm(film, expOpeningToggle, true);
      expBackdrop.querySelector('.exp-close').focus({preventScroll:true});
    };

    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-expand-btn]');
      if (btn) {
        ev.preventDefault();
        ev.stopPropagation();
        try { openExpand(JSON.parse(btn.closest('[data-product]').getAttribute('data-product') || '{}'), document.activeElement?.matches('[data-feature]') ? document.activeElement : btn); } catch {}
        return;
      }
      if (ev.target === expBackdrop || ev.target.closest('[data-expand-close]')) closeExpand();
    });

    if (expScrollBtn) expScrollBtn.addEventListener('click', () => window.nextPanel(expIframe));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        closeExpand();
        closeMenu();
      }
    });
  } else {
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeMenu(); });
  }

  // ── PDP media tab switcher (Cover/Opening slot <-> Live Invitation Website) ──
  document.querySelectorAll('[data-pdp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-pdp-tab');
      document.querySelectorAll('[data-pdp-tab]').forEach((b) => b.classList.toggle('on', b === btn));
      document.querySelectorAll('[data-pdp-pane]').forEach((pane) => {
        const show = pane.getAttribute('data-pdp-pane') === mode;
        pane.hidden = !show;
        if (show) {
          const iframe = pane.querySelector('iframe[data-src]');
          if (iframe && !iframe.getAttribute('src')) iframe.setAttribute('src', iframe.getAttribute('data-src'));
          if (typeof window.fitScaledFrames === 'function') requestAnimationFrame(window.fitScaledFrames);
        }
      });
    });
  });

  // ── Copy to clipboard buttons ──
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-copy]');
    if (!btn) return;
    const val = btn.getAttribute('data-copy') || '';
    if (!val) return;
    navigator.clipboard?.writeText(val).then(() => {
      const doneText = btn.getAttribute('data-copied-label') || 'Copied';
      window.sealedToast(doneText);
    }).catch(() => {});
  });

  // ── FAQ live filter ──
  const faqSearch = document.querySelector('[data-faq-search]');
  if (faqSearch) {
    const items = Array.from(document.querySelectorAll('.faq-item'));
    faqSearch.addEventListener('input', () => {
      const q = faqSearch.value.trim().toLowerCase();
      items.forEach((d) => {
        const match = !q || d.textContent.toLowerCase().includes(q);
        d.hidden = !match;
        if (q && match) d.open = true;
      });
    });
  }

  // ── Contact page WhatsApp inquiry composer ──
  const waComposer = document.getElementById('waComposer');
  if (waComposer) {
    waComposer.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const base = waComposer.getAttribute('data-wa-base') || '';
      const fd = new FormData(waComposer);
      const topic = (fd.get('topic') || '').toString().trim();
      const code = (fd.get('code') || '').toString().trim();
      const msg = (fd.get('message') || '').toString().trim();
      const lines = [`Hello ${waComposer.getAttribute('data-brand') || 'Paper Theater'}!`];
      if (topic) lines.push(`Topic: ${topic}`);
      if (code) lines.push(`Order code: ${code}`);
      if (msg) lines.push('', msg);
      recordLead('question', '');
      window.open(`${base}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
    });
  }

  // ── Subtle 3D tilt on package cards ──
  if (finePointer && !reduced) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${(px * 5).toFixed(2)}deg) rotateX(${(-py * 5).toFixed(2)}deg) translateY(-3px)`;
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });

    // CTA mouse ambient glow
    const cta = document.querySelector('.cta');
    if (cta) {
      cta.addEventListener('mousemove', (e) => {
        const r = cta.getBoundingClientRect();
        const mx = (((e.clientX - r.left) / r.width - 0.5) * 24).toFixed(1) + '%';
        const my = (((e.clientY - r.top) / r.height - 0.5) * 24).toFixed(1) + '%';
        cta.style.setProperty('--mx', mx);
        cta.style.setProperty('--my', my);
      });
    }

  }

  // ── Lead tracking beacon ──
  function recordLead(kind, design) {
    const payload = JSON.stringify({
      kind: kind || 'question',
      design: design || '',
      page: location.pathname,
      lang: (window.SEALED && window.SEALED.lang) || 'en',
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/leads', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
    }
  }
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-lead]');
    if (!a) return;
    recordLead(a.getAttribute('data-lead'), a.getAttribute('data-design') || '');
  });

  // ── Playful tab-title wink when switching away from the storefront ──
  const originalTitle = document.title;
  const winkTitles = { en: 'Paper Theater', es: 'Psst… ¿qué invitación es?', ru: 'Тсс… что за приглашение?', ar: 'مهلاً… ما هي الدعوة؟' };
  const langCode = (window.SEALED && window.SEALED.lang) || 'en';
  const awayTitle = winkTitles[langCode] || winkTitles.en;
  if (originalTitle && !location.pathname.startsWith('/admin') && !location.pathname.startsWith('/i/')) {
    document.addEventListener('visibilitychange', () => {
      document.title = document.hidden ? awayTitle : originalTitle;
    });
  }

})();
