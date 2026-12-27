(() => {
  'use strict';

  const app = document.getElementById('manageApp');
  if (!app) return;

  const code = app.dataset.code || '';
  const key = app.dataset.key || '';
  const hasRsvp = app.dataset.rsvp === '1';

  // ── Tabs ──
  const tabs = document.querySelectorAll('[data-mng-tab]');
  const panes = document.querySelectorAll('[data-mng-pane]');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-mng-tab');
      tabs.forEach((b) => b.classList.toggle('on', b === btn));
      panes.forEach((p) => { p.hidden = p.getAttribute('data-mng-pane') !== target; });
      if (target === 'replies' && hasRsvp) loadRsvps();
    });
  });

  // ── Publish / Unpublish toggle ──
  const pubBtn = document.getElementById('pubToggleBtn');
  const pubBadge = document.getElementById('pubBadge');
  if (pubBtn) {
    pubBtn.addEventListener('click', async () => {
      const next = pubBtn.dataset.published !== '1';
      pubBtn.disabled = true;
      try {
        const res = await fetch(`/api/manage/${encodeURIComponent(code)}/publish?k=${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ published: next }),
        });
        const data = await res.json();
        if (res.ok) {
          pubBtn.dataset.published = data.published ? '1' : '0';
          pubBtn.textContent = data.published ? app.dataset.unpublishBtn : app.dataset.publishBtn;
          pubBtn.classList.toggle('btn-ghost', data.published);
          pubBtn.classList.toggle('btn-red', !data.published);
          if (pubBadge) {
            pubBadge.textContent = data.published ? app.dataset.pubLabel : app.dataset.draftLabel;
            pubBadge.classList.toggle('live', data.published);
            pubBadge.classList.toggle('draft', !data.published);
          }
          window.sealedToast?.(data.published ? app.dataset.pubLabel : app.dataset.draftLabel);
        }
      } finally {
        pubBtn.disabled = false;
      }
    });
  }

  // ── Programme moments add / remove ──
  const momentList = document.getElementById('momentList');
  const addMomentBtn = document.getElementById('addMomentBtn');
  const remMomentBtn = document.getElementById('remMomentBtn');
  if (momentList && addMomentBtn && remMomentBtn) {
    addMomentBtn.addEventListener('click', () => {
      if (momentList.children.length >= 6) return;
      const row = document.createElement('div');
      row.className = 'moment-row';
      row.innerHTML = `
        <input type="text" class="input" data-m-title placeholder="${esc(momentList.dataset.phTitle || 'Title')}">
        <input type="text" class="input" data-m-time placeholder="19:00">
        <input type="text" class="input" data-m-details placeholder="${esc(momentList.dataset.phDetails || 'Details')}">
      `;
      momentList.appendChild(row);
    });
    remMomentBtn.addEventListener('click', () => {
      if (momentList.children.length > 1) momentList.lastElementChild.remove();
    });
  }

  // ── Save Event Details ──
  const detailsForm = document.getElementById('detailsForm');
  const saveStatus = document.getElementById('saveStatus');
  if (detailsForm) {
    detailsForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(detailsForm);
      const programme = Array.from(document.querySelectorAll('#momentList .moment-row')).map((row) => ({
        title: row.querySelector('[data-m-title]')?.value.trim() || '',
        time: row.querySelector('[data-m-time]')?.value.trim() || '',
        details: row.querySelector('[data-m-details]')?.value.trim() || '',
      }));
      const payload = {
        nameA: fd.get('nameA') || '',
        nameB: fd.get('nameB') || '',
        age: fd.get('age') || '',
        date: fd.get('date') || '',
        time: fd.get('time') || '',
        endDate: fd.get('endDate') || '',
        endTime: fd.get('endTime') || '',
        venueName: fd.get('venueName') || '',
        venueAddress: fd.get('venueAddress') || '',
        mapLink: fd.get('mapLink') || '',
        message: fd.get('message') || '',
        programme,
        dress: fd.get('dress') || '',
        gifts: fd.get('gifts') || '',
        children: fd.get('children') || '',
        photos: fd.get('photos') || '',
        contactName: fd.get('contactName') || '',
        contactPhone: fd.get('contactPhone') || '',
        faq: fd.get('faq') || '',
        questionnaire: {
          replyBy: fd.get('qReplyBy') || '',
          companion: fd.get('qCompanion') !== '0',
          children: fd.get('qChildren') === '1',
          accommodation: fd.get('qAccommodation') === '1',
          meal: fd.get('qMeal') || '',
          drink: fd.get('qDrink') || '',
          travel: fd.get('qTravel') === '1',
        },
        music: fd.get('music') || 'template',
        musicUrl: fd.get('musicUrl') || '',
      };

      const btn = detailsForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const res = await fetch(`/api/manage/${encodeURIComponent(code)}?k=${encodeURIComponent(key)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          if (saveStatus) saveStatus.textContent = `✓ ${app.dataset.savedLabel || 'Saved'} · ${ts}`;
          window.sealedToast?.(app.dataset.savedLabel || 'Saved');
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  // ── Load Guest Replies ──
  const refreshBtn = document.getElementById('refreshRsvpsBtn');
  if (refreshBtn) refreshBtn.addEventListener('click', loadRsvps);

  async function loadRsvps() {
    const res = await fetch(`/api/manage/${encodeURIComponent(code)}/rsvps?k=${encodeURIComponent(key)}`);
    if (!res.ok) return;
    const { rsvps = [] } = await res.json();

    let yes = 0, no = 0, maybe = 0, headcount = 0;
    for (const r of rsvps) {
      if (r.attending === 'yes') {
        yes++;
        headcount += 1 + (r.companion_name ? 1 : 0) + (Number(r.children) || 0);
      } else if (r.attending === 'no') no++;
      else maybe++;
    }
    setText('kpiYes', yes);
    setText('kpiNo', no);
    setText('kpiMaybe', maybe);
    setText('kpiTotal', headcount);

    const empty = document.getElementById('rsvpEmpty');
    const wrap = document.getElementById('rsvpTableWrap');
    const tbody = document.getElementById('rsvpTbody');
    if (!rsvps.length) {
      if (empty) empty.hidden = false;
      if (wrap) wrap.hidden = true;
      return;
    }
    if (empty) empty.hidden = true;
    if (wrap) wrap.hidden = false;
    if (tbody) {
      tbody.innerHTML = rsvps.map((r) => `
        <tr>
          <td><strong>${esc(r.guest_name)}</strong>${r.contact ? `<div style="font-size:.76rem;color:var(--ash)">${esc(r.contact)}</div>` : ''}</td>
          <td><span class="att-tag ${esc(r.attending)}">${esc(r.attending)}</span></td>
          <td>${r.companion_name ? `+ ${esc(r.companion_name)}` : '—'}${r.children ? ` · ${r.children} kids` : ''}</td>
          <td>${[r.meal, r.drink].filter(Boolean).map(esc).join(' · ') || '—'}</td>
          <td>${[r.moments, r.travel, r.accommodation === 'yes' ? 'Needs stay' : '', r.note].filter(Boolean).map(esc).join(' — ') || '—'}</td>
          <td style="font-family:var(--mono);font-size:.74rem;color:var(--ash)">${esc((r.updated_at || r.created_at || '').slice(0, 16))}</td>
        </tr>
      `).join('');
    }
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
