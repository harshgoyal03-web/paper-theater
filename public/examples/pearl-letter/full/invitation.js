'use strict';

const byId = id => document.getElementById(id);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);
const guest = (query.get('g') || '').trim().slice(0, 60);
if (guest) {
  byId('coverTo').textContent = guest;
  byId('letterTo').textContent = guest;
}

// Keep the page navigable if the video cannot be decoded or never starts.
function opening() {
  const cover = byId('cover');
  const film = byId('film');
  // The catalogue shows the opening and the scrollable invitation side by side.
  const embedded = window.self !== window.top && (query.has('preview') || query.has('skip'));
  const showStill = embedded || query.has('open') || ['#rsvp','#letter'].includes(location.hash);
  if (!showStill && !reduced) {
    const net = navigator.connection;
    film.preload = net?.saveData || /2g|3g/.test(net?.effectiveType) ? 'none' : 'auto';
    film.src = 'film.mp4';
  }
  const skip = byId('skip');
  const rest = document.querySelectorAll('main > section:not(.first)');
  const reveal = () => root.classList.add('is-names');
  let watchdog;
  const finish = () => {
    if (!root.classList.contains('is-intro')) return;
    clearTimeout(watchdog);
    // Hold the decoded end frame. When skipping, fade to the matching still.
    if (film.ended) root.classList.add('is-held');
    film.pause();
    byId('firstImg').src = 'film-last.jpg';
    reveal();
    root.classList.remove('is-playing', 'is-intro');
    root.classList.add('is-opened');
    cover.inert = true;
    skip.disabled = true;
    skip.hidden = true;
    if (showStill) cover.hidden = true;
    rest.forEach(section => section.inert = false);
  };
  const start = () => {
    if (reduced || film.error || film.networkState === 3) return finish();
    cover.inert = true;
    root.classList.add('is-playing');
    skip.textContent = 'Skip film';
    watchdog = setTimeout(finish, 4500);
    try { film.play()?.catch(finish); } catch { finish(); }
  };
  film.addEventListener('timeupdate', () => {
    if (!root.classList.contains('is-playing')) return;
    clearTimeout(watchdog);
    watchdog = setTimeout(finish, 4500);
    if (film.currentTime >= 7.45) reveal();
  });
  film.addEventListener('ended', finish);
  film.addEventListener('error', () => { if (root.classList.contains('is-playing')) finish(); });
  skip.addEventListener('click', finish);
  cover.addEventListener('click', start);
  cover.addEventListener('keydown', e => {
    if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); start(); }
  });
  if (showStill) {
    finish();
  } else {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    rest.forEach(section => section.inert = true);
  }
}

function entranceEffects() {
  const observe = !reduced && 'IntersectionObserver' in window;
  const date = document.querySelector('.num');
  if (observe) {
    // Every column ends on its actual digit. The date remains on the time element.
    const digits = [...date.textContent].map((char, index) => {
      const slot = document.createElement('span');
      slot.setAttribute('aria-hidden', 'true');
      if (char === '.') {
        slot.className = 'dot';
        slot.textContent = char;
      } else {
        slot.className = 'dg';
        slot.style.setProperty('--i', index);
        const roll = document.createElement('span');
        roll.textContent = char;
        const earlier = Array.from({length:9}, (_,i) => (Number(char) + i + 1) % 10);
        roll.dataset.reel = earlier.join('\n');
        slot.append(roll);
      }
      return slot;
    });
    date.replaceChildren(...digits);
    document.querySelectorAll('h2.t:not(.rsvp .t)').forEach(title => {
      const words = title.textContent.trim().split(/\s+/);
      title.textContent = '';
      words.forEach((text, i) => {
        const word = document.createElement('span');
        const inner = document.createElement('span');
        word.className = 'w';
        inner.textContent = text;
        inner.style.setProperty('--i', i);
        word.append(inner);
        if (i) title.append(' ');
        title.append(word);
      });
    });
    document.querySelectorAll('#calG td').forEach((td,i) => td.style.setProperty('--i', i));
  }
  const io = observe && new IntersectionObserver((items, observer) => {
    for (const item of items) {
      if (!item.isIntersecting) continue;
      item.target.classList.add('is-in');
      observer.unobserve(item.target);
    }
  }, {rootMargin:'100% 0px 12%'});
  document.querySelectorAll('.rv,.pal,.cal,h2.t,.story__ph').forEach(el => {
    if (io) io.observe(el);
    else el.classList.add('is-in');
  });

  // Reserve the open envelope's full height before scrolling to the date.
  const letter = byId('letter');
  const env = byId('env');
  const card = byId('card');
  function sizeLetter() {
    const h = env.offsetHeight;
    letter.style.setProperty('--eh', h+'px');
    letter.style.setProperty('--rise', Math.max(0, card.offsetHeight - h*.7)+'px');
  }
  sizeLetter();
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(sizeLetter);
    ro.observe(env);
    ro.observe(card);
  } else window.addEventListener('resize', sizeLetter);
  document.fonts?.ready.then(sizeLetter);

  if (!io) {
    letter.classList.add('is-env','is-out');
    return;
  }
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    letter.classList.add('is-env');
    setTimeout(() => letter.classList.add('is-out'), 1050);
  }, {threshold:.12}).observe(env);

  const photos = document.querySelectorAll('.story__ph img');
  let pending = false;
  function movePhotos() {
    pending = false;
    for (const photo of photos) {
      const frame = photo.parentElement.getBoundingClientRect();
      const offset = (frame.top + frame.height / 2) / innerHeight - .5;
      if (Math.abs(offset) <= 1.5) {
        const shift = -Math.max(-1, Math.min(1,offset)) * Math.min(22, frame.height*.06);
        photo.style.setProperty('--py',shift+'px');
      }
    }
  }
  addEventListener('scroll', () => {
    if (!pending) requestAnimationFrame(movePhotos);
    pending = true;
  }, {passive:true});
}

function calendarActions() {
  const dialog = byId('calendar');
  document.querySelectorAll('.cal-trigger').forEach(trigger => {
    trigger.addEventListener('click', () => {
      if (!dialog.showModal) return dialog.querySelector('a[download]').click();
      dialog.showModal();
    });
  });
  dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target.closest('a')) dialog.close();
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  const start = Date.parse(document.querySelector('.num').dateTime);
  const cells = document.querySelectorAll('[data-cd]');
  const tick = () => {
    const seconds = Math.max(0, Math.floor((start - Date.now()) / 1000));
    const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];
    cells.forEach((cell,i) => {
      const value = String(values[i]).padStart(i ? 2 : 1, '0');
      if (cell.textContent !== value) cell.textContent = value;
    });
    if (seconds === 0) {
      document.querySelector('[data-block="countdown"] .caps').textContent = '18 December 2027';
      document.querySelector('.cd').hidden = true;
      clearInterval(timer);
    }
  };
  const timer = setInterval(tick, 1000);
  tick();
  document.addEventListener('visibilitychange', tick);
}

function rsvp() {
  const box = byId('rsvpBox');
  const form = byId('form');
  const title = box.querySelector('.t');
  const name = byId('gName');
  const key = 'paper-theater:pearl-letter:demo' + (guest ? ':'+guest : '');
  const fields = ['name','come','plus','song','food','msg'];
  let reply;
  function show(data) {
    reply = data;
    const yes = data.come === 'yes';
    title.textContent = {yes:'See you there', no:'We’ll miss you', later:'Thank you'}[data.come];
    byId('doneP').textContent = 'Your reply is saved in this browser only.';
    byId('ticket').hidden = !yes;
    byId('tkSave').hidden = !yes;
    byId('tkName').textContent = data.name;
    byId('tkPlus').textContent = data.plus ? 'with ' + data.plus : '';
    box.classList.add('is-sent');
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.name && ['yes','no','later'].includes(saved.come)) {
      fields.forEach(k => form.elements.namedItem(k).value = saved[k] || '');
      box.dataset.come = saved.come;
      show(saved);
    }
  } catch { /* A storage failure is reported when saving. */ }
  form.addEventListener('change', e => {
    if (e.target.name !== 'come') return;
    box.dataset.come = e.target.value;
    byId('comeErr').hidden = true;
  });
  name.addEventListener('input', () => {
    if (name.value.trim()) { byId('gNameErr').hidden = true; name.removeAttribute('aria-invalid'); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(fields.map(k => [k, form.elements.namedItem(k).value.trim()]));
    byId('gNameErr').hidden = !!data.name;
    name.setAttribute('aria-invalid', String(!data.name));
    byId('comeErr').hidden = !!data.come;
    if (!data.name) return name.focus();
    if (!data.come) return form.querySelector('input[type=radio]').focus();
    if (data.come !== 'yes') {
      for (const k of ['plus','song','food']) delete data[k];
    }
    try { localStorage.setItem(key, JSON.stringify(data)); }
    catch { byId('saveErr').hidden = false; return; }
    byId('saveErr').hidden = true;
    show(data);
    byId('done').focus({preventScroll:true});
    box.scrollIntoView({block:'start',behavior:reduced ? 'instant' : 'smooth'});
  });
  byId('again').addEventListener('click', () => {
    title.textContent = 'Will you join us?';
    box.classList.remove('is-sent');
    name.focus();
  });
  byId('tkSave').addEventListener('click', () => saveTicket(reply));
}

async function saveTicket(data) {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7f0ea'; ctx.fillRect(0,0,1080,1500);
  ctx.fillStyle = '#7a0c16'; ctx.fillRect(90,110,900,1280);
  ctx.strokeStyle = '#fffaf58c'; ctx.lineWidth = 2; ctx.strokeRect(116,136,848,1228);
  ctx.fillStyle = '#fffaf5';
  ctx.textAlign = 'center';
  function write(text,y,size,style='italic 400',font='"Bodoni Moda",serif') {
    ctx.font = style+' '+size+'px '+font;
    ctx.fillText(text,540,y,808);
  }
  const label = (text,y) => write(text,y,28,'400','Jost,sans-serif');
  label('A D M I T',270);
  write(data.name,425,88);
  if (data.plus) write('with '+data.plus,515,46);
  const labels = ['D A T E','T I M E','P L A C E'];
  document.querySelectorAll('.ticket__grid dd').forEach((field,i) => {
    label(labels[i],655+170*i);
    write(field.textContent,725+170*i,i === 2 ? 50 : 60);
  });
  write('Anaya & Aarav',1260,84,'400','Pinyon,cursive');
  canvas.toBlob(async blob => {
    const file = new File([blob], 'Anaya-Aarav-ticket.png', {type:'image/png'});
    if (navigator.canShare?.({files:[file]})) {
      try { await navigator.share({files:[file],title:'Anaya & Aarav'}); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),60000);
  },'image/png');
}

opening();
entranceEffects();
calendarActions();
rsvp();
