(() => {
  'use strict';

  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;
  const code = body.dataset.code || '';
  const isDemo = body.dataset.demo === '1';
  const dateStr = body.dataset.date || '';
  const timeStr = body.dataset.time || '16:00';
  const names = body.dataset.names || 'Celebration';
  const venue = body.dataset.venue || '';
  const musicMode = body.dataset.music || 'template';
  const musicUrl = body.dataset.musicUrl || '';
  const lang = document.documentElement.lang || 'en';

  // ── 1. 3D Envelope Opening ──
  const envStage = document.getElementById('envStage');
  const envTrigger = document.getElementById('envTrigger');
  const envSkip = document.getElementById('envSkip');
  const envVideoWrap = document.getElementById('envVideoWrap');
  const envVideo = document.getElementById('envVideo');
  const replayBtn = document.getElementById('replayOpeningBtn');

  const finishOpening = () => {
    if (envVideoWrap) envVideoWrap.hidden = true;
    if (envStage) {
      envStage.classList.add('is-gone');
      envStage.classList.remove('is-opening');
    }
    body.classList.remove('is-locked');
  };

  const playOpening = () => {
    if (!envStage || envStage.classList.contains('is-opening')) return;
    if(reduced) return finishOpening();
    envStage.classList.add('is-opening');
    const seal=envStage.querySelector('.env-seal');
    if(seal) {
      for(let n=0;n<20;n++){
        const a=n*Math.PI/10, star=document.createElement('i');
        star.textContent='✦';
        star.style.cssText='position:absolute;top:50%;left:50%;z-index:9;color:#f6d78c;pointer-events:none';
        envTrigger.append(star);
        const radius=65+Math.random()*100;
        const end='translate('+Math.cos(a)*radius+'px,'+Math.sin(a)*radius+'px) rotate(120deg) scale(.2)';
        star.animate([{opacity:1,transform:'scale(.7)'},{transform:end,opacity:0}],{duration:700+Math.random()*350,easing:'ease-out'}).onfinish=()=>star.remove();
      }
    }
    if (envVideoWrap && envVideo) {
      setTimeout(() => {
        envVideoWrap.hidden = false;
        envVideo.currentTime = 0;
        envVideo.play().then(() => {
          envVideo.onended = finishOpening;
        }).catch(finishOpening);
      }, 900);
    } else {
      setTimeout(finishOpening, 1250);
    }
  };

  if (envTrigger) {
    envTrigger.addEventListener('click', playOpening);
    envTrigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playOpening(); }
    });
  }
  if (envSkip) envSkip.addEventListener('click', finishOpening);
  if (replayBtn && envStage) {
    replayBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduced?'auto':'smooth' });
      envStage.classList.remove('is-gone', 'is-opening');
      body.classList.add('is-locked');
    });
  }

  // ── 2. 3D Flip Letter ──
  const flipWrap = document.getElementById('flipWrap');
  if (flipWrap) {
    const toggleFlip = () => flipWrap.classList.toggle('is-flipped');
    flipWrap.addEventListener('click', toggleFlip);
    flipWrap.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFlip(); }
    });
  }

  // ── 3. Format Date, Calendar Sheet, Live Countdown & Demo ICS ──
  if (dateStr) {
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const [hh, min] = (timeStr || '16:00').split(':').map(Number);
    const eventDt = new Date(yy, (mm || 1) - 1, dd || 1, hh || 16, min || 0, 0);

    try {
      const longFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(eventDt);
      const monthFmt = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(eventDt);
      const heroDateFmt = document.getElementById('heroDateFmt');
      const scratchDateText = document.getElementById('scratchDateText');
      const calMonthTitle = document.getElementById('calMonthTitle');
      if (heroDateFmt) heroDateFmt.textContent = `${longFmt}${timeStr ? ' · ' + timeStr : ''}`;
      if (scratchDateText) scratchDateText.textContent = longFmt;
      if (calMonthTitle) calMonthTitle.textContent = monthFmt;
    } catch {}

    // Render month calendar cells
    const calCells = document.getElementById('calCells');
    if (calCells && yy && mm) {
      const dows = [];
      for (let i = 1; i <= 7; i++) {
        // Monday..Sunday short labels
        const d = new Date(2026, 0, 4 + i);
        try { dows.push(new Intl.DateTimeFormat(lang, { weekday: 'narrow' }).format(d)); }
        catch { dows.push(['M', 'T', 'W', 'T', 'F', 'S', 'S'][i - 1]); }
      }
      const firstDow = (new Date(yy, mm - 1, 1).getDay() + 6) % 7; // Monday=0
      const daysInMonth = new Date(yy, mm, 0).getDate();
      const frag = document.createDocumentFragment();
      dows.forEach((w) => {
        const s = document.createElement('span');
        s.className = 'cal-dow';
        s.textContent = w;
        frag.appendChild(s);
      });
      for (let e = 0; e < firstDow; e++) {
        const blank = document.createElement('span');
        blank.className = 'cal-day';
        frag.appendChild(blank);
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const cell = document.createElement('span');
        cell.className = 'cal-day' + (day === dd ? ' is-hit' : '');
        cell.textContent = String(day);
        frag.appendChild(cell);
      }
      calCells.replaceChildren(frag);
    }

    // Live countdown
    const dEl = document.querySelector('[data-cd="d"]');
    const hEl = document.querySelector('[data-cd="h"]');
    const mEl = document.querySelector('[data-cd="m"]');
    const sEl = document.querySelector('[data-cd="s"]');
    const tickCountdown = () => {
      const diff = Math.max(0, eventDt.getTime() - Date.now());
      const days = Math.floor(diff / 86400000);
      const hrs = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      if (dEl) dEl.textContent = String(days).padStart(2, '0');
      if (hEl) hEl.textContent = String(hrs).padStart(2, '0');
      if (mEl) mEl.textContent = String(mins).padStart(2, '0');
      if (sEl) sEl.textContent = String(secs).padStart(2, '0');
    };
    tickCountdown();
    setInterval(tickCountdown, 1000);

    // Demo mode client-side .ics download
    const calBtn = document.getElementById('calBtn');
    if (calBtn && calBtn.getAttribute('href') === '#') {
      const pad2 = (n) => String(n).padStart(2, '0');
      const startIcs = `${yy}${pad2(mm)}${pad2(dd)}T${pad2(hh || 16)}${pad2(min || 0)}00`;
      const endIcs = `${yy}${pad2(mm)}${pad2(dd)}T${pad2(Math.min(23, (hh || 16) + 4))}${pad2(min || 0)}00`;
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PAPER THEATER//Invitation//EN', 'BEGIN:VEVENT',
        `DTSTART:${startIcs}`, `DTEND:${endIcs}`, `SUMMARY:${names}`, `LOCATION:${venue}`,
        'END:VEVENT', 'END:VCALENDAR',
      ].join('\r\n');
      calBtn.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
      calBtn.setAttribute('download', 'invitation.ics');
    }
  }

  // ── 4. Interactive Brush / Scratch-to-Reveal Foil Canvas ──
  const canvas = document.getElementById('scratchCanvas');
  const scratchSkip = document.getElementById('scratchSkip');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--iacc').trim() || '#c9a24a';
    if (ctx) {
      const w = canvas.width, h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, accent);
      grad.addColorStop(0.5, '#f2e3c2');
      grad.addColorStop(1, accent);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#241812';
      ctx.font = '500 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✦ BRUSH WITH YOUR FINGER ✦', w / 2, h / 2 + 4);

      let drawing = false, strokes = 0;
      const scratchAt = (clientX, clientY) => {
        const r = canvas.getBoundingClientRect();
        const x = ((clientX - r.left) / r.width) * w;
        const y = ((clientY - r.top) / r.height) * h;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
        strokes++;
        if (strokes > 28) canvas.classList.add('is-cleared');
      };

      canvas.addEventListener('pointerdown', (e) => { drawing = true; scratchAt(e.clientX, e.clientY); });
      window.addEventListener('pointerup', () => { drawing = false; });
      canvas.addEventListener('pointermove', (e) => { if (drawing) scratchAt(e.clientX, e.clientY); });
    }
    if (scratchSkip) scratchSkip.addEventListener('click', () => canvas.classList.add('is-cleared'));
  }

  // ── 5. Music Control (Custom URL or Gentle Ambient WebAudio Pad) ──
  const musicBtn = document.getElementById('musicBtn');
  if (musicBtn && musicMode !== 'none') {
    let playing = false, audioEl = null, audioCtx = null, masterGain = null;

    const startAmbientPad = () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) {
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.035;
        masterGain.connect(audioCtx.destination);
        // Warm major-9th ambient chord (C4, E4, G4, B4, D5)
        [261.63, 329.63, 392.0, 493.88].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = i % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq;
          g.gain.value = 0.25;
          osc.connect(g);
          g.connect(masterGain);
          osc.start();
        });
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      masterGain.gain.setTargetAtTime(0.035, audioCtx.currentTime, 0.4);
    };

    const stopAmbientPad = () => {
      if (audioCtx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
      }
    };

    musicBtn.addEventListener('click', () => {
      playing = !playing;
      musicBtn.textContent = playing ? musicBtn.dataset.labelMute : musicBtn.dataset.labelPlay;
      if (musicMode === 'custom' && musicUrl) {
        if (!audioEl) {
          audioEl = new Audio(musicUrl);
          audioEl.loop = true;
        }
        if (playing) audioEl.play().catch(() => {});
        else audioEl.pause();
      } else {
        if (playing) startAmbientPad();
        else stopAmbientPad();
      }
    });
  }

  // ── 6. Online RSVP Form ──
  const rsvpForm = document.getElementById('rsvpForm');
  const rsvpThanks = document.getElementById('rsvpThanks');
  const rsvpEditBtn = document.getElementById('rsvpEditBtn');
  const rsvpExtra = document.getElementById('rsvpExtraFields');
  if (rsvpForm) {
    const tokKey = `sealed_rsvp_${code || 'demo'}`;

    const syncAttending = () => {
      const val = (rsvpForm.querySelector('input[name="attending"]:checked') || {}).value || 'yes';
      rsvpForm.querySelectorAll('.rsvp-pill').forEach((lbl) => {
        const inp = lbl.querySelector('input');
        lbl.classList.toggle('on', !!inp?.checked);
      });
      if (rsvpExtra) rsvpExtra.hidden = val === 'no';
    };
    rsvpForm.addEventListener('change', syncAttending);
    syncAttending();

    if (rsvpEditBtn) {
      rsvpEditBtn.addEventListener('click', () => {
        if (rsvpThanks) rsvpThanks.hidden = true;
        rsvpForm.hidden = false;
      });
    }

    rsvpForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(rsvpForm);
      const moments = fd.getAll('moments').map(String);
      const payload = {
        token: localStorage.getItem(tokKey) || '',
        name: (fd.get('name') || '').toString().trim(),
        attending: (fd.get('attending') || 'yes').toString(),
        companion: (fd.get('companion') || '').toString().trim(),
        children: Number(fd.get('children') || 0),
        meal: (fd.get('meal') || '').toString(),
        drink: (fd.get('drink') || '').toString(),
        moments,
        travel: (fd.get('travel') || '').toString().trim(),
        accommodation: (fd.get('accommodation') || '').toString(),
        contact: (fd.get('contact') || '').toString().trim(),
        note: (fd.get('note') || '').toString().trim(),
      };
      if (!payload.name) return;

      if (isDemo || !code) {
        rsvpForm.hidden = true;
        if (rsvpThanks) rsvpThanks.hidden = false;
        return;
      }

      const btn = rsvpForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const res = await fetch(`/api/rsvp/${encodeURIComponent(code)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok) {
          if (data.token) { try { localStorage.setItem(tokKey, data.token); } catch {} }
          rsvpForm.hidden = true;
          if (rsvpThanks) rsvpThanks.hidden = false;
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
})();
