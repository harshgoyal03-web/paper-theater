(() => {
  'use strict';

  const app = document.getElementById('orderApp');
  const form = document.getElementById('orderForm');
  if (!app || !form) return;

  const design = app.dataset.design || '';
  const designName = app.dataset.designName || '';
  const isSoon = app.dataset.soon === '1';
  const lang = app.dataset.lang || 'en';
  const cur = app.dataset.currency;
  const waBase = app.dataset.waBase || '';
  const brand = app.dataset.brand || 'Paper Theater';
  const pkgs = JSON.parse(app.dataset.pkgs || '{}');
  const draftKey = `sealed_draft_${design}`;
  const signatureNote = document.getElementById('signatureNote');

  const sumPkgName = document.getElementById('sumPkgName');
  const sumBase = document.getElementById('sumBase');
  const sumTotal = document.getElementById('sumTotal');
  const mobileTotal = document.getElementById('mobileTotal');
  const sumInc = document.getElementById('sumInc');
  const errEl = document.getElementById('ordError');
  const submitBtn = document.getElementById('ordSubmit');
  const mobileSubmitBtn = document.getElementById('mobileSubmitBtn');

  const amount = new Intl.NumberFormat('en-IN');
  const money = (n) => `${cur}${amount.format(n)}`;

  // Restore saved draft from localStorage
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) || 'null');
    if (saved && typeof saved === 'object') {
      for (const [k, v] of Object.entries(saved)) {
        const el = form.elements.namedItem(k);
        if (!el || v == null) continue;
        if (k === 'package' && new URLSearchParams(location.search).has('package')) continue;
        if (el.type === 'checkbox') el.checked = el.value === v;
        else if (el instanceof RadioNodeList) {
          Array.from(el).forEach((r) => { if (r.value === String(v)) r.checked = true; });
        } else if ('value' in el) {
          el.value = String(v);
        }
      }
    }
  } catch {}

  function currentPkg() {
    const checked = form.querySelector('input[name="package"]:checked');
    return (checked && checked.value) || 'invitation';
  }

  function syncUI() {
    const pkg = currentPkg();
    const pkgInfo = pkgs[pkg] || pkgs.invitation;

    // Highlight package cards
    form.querySelectorAll('[data-pkg-card]').forEach((c) => {
      c.classList.toggle('on', c.getAttribute('data-pkg-card') === pkg);
    });

    signatureNote.hidden = pkg !== 'custom';
    const inputA = document.getElementById('fNameA');

    // Totals & inclusions
    const total = pkgInfo.price;
    if (sumPkgName) sumPkgName.textContent = pkgInfo.name;
    if (sumBase) sumBase.textContent = money(pkgInfo.price);
    if (sumTotal) sumTotal.textContent = money(total);
    if (mobileTotal) mobileTotal.textContent = money(total);
    if (sumInc && Array.isArray(pkgInfo.items)) {
      sumInc.innerHTML = pkgInfo.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('');
    }

    // Step indicator progression
    const hasDetails = Boolean(inputA?.value.trim() && document.getElementById('fWhatsapp')?.value.trim());
    document.querySelector('[data-step-pill="2"]')?.classList.toggle('on', hasDetails);
    document.querySelector('[data-step-pill="3"]')?.classList.toggle('on', hasDetails);

    // Save draft
    try {
      const fd = new FormData(form);
      const obj = {};
      for (const [k, v] of fd.entries()) obj[k] = v;
      localStorage.setItem(draftKey, JSON.stringify(obj));
    } catch {}
  }

  form.addEventListener('change', syncUI);
  form.addEventListener('input', syncUI);
  syncUI();

  if (mobileSubmitBtn) {
    mobileSubmitBtn.addEventListener('click', () => {
      form.requestSubmit ? form.requestSubmit() : submitBtn?.click();
    });
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (errEl) errEl.hidden = true;

    const fd = new FormData(form);
    const payload = {
      lang,
      design,
      package: currentPkg(),
      colour: (fd.get('colour') || '').toString().trim(),
      nameA: (fd.get('nameA') || '').toString().trim(),
      nameB: (fd.get('nameB') || '').toString().trim(),
      age: (fd.get('age') || '').toString().trim(),
      date: (fd.get('date') || '').toString().trim(),
      whatsapp: (fd.get('whatsapp') || '').toString().trim(),
      email: (fd.get('email') || '').toString().trim(),
      instagram: (fd.get('instagram') || '').toString().trim(),
      brief: currentPkg() === 'custom'
        ? [['logo','page','other'].map(k => fd.get(k)).filter(Boolean).join(', '), fd.get('brief')?.trim()].filter(Boolean).join(' — ')
        : '',
    };

    // If this catalogue design is currently "Coming soon", send a rich reservation request on WhatsApp
    if (isSoon) {
      const pkgInfo = pkgs[payload.package] || pkgs.invitation;
      const total = pkgInfo.price;
      const names = [payload.nameA, payload.nameB].filter(Boolean).join(' & ');
      const lines = [
        `Hello ${brand}! I would like to reserve a Coming Soon design.`,
        `Design: ${designName}`,
        `Package: ${pkgInfo.name}`,
        names ? `Names: ${names}` : '',
        payload.date ? `Event date: ${payload.date}` : '',
        payload.colour ? `3D opening colour: ${payload.colour}` : '',
        payload.brief ? `Notes: ${payload.brief}` : '',
        `Plan price: ${money(total)}`,
        'Please confirm the details and share a preview for final approval before payment.',
      ].filter(Boolean);
      fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'notify', design, page: location.pathname, lang }),
        keepalive: true,
      }).catch(() => {});
      window.open(`${waBase}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = submitBtn.dataset.sendingLabel || 'Preparing…';
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (errEl) {
          errEl.textContent = data.error || 'Please check the required fields.';
          errEl.hidden = false;
          errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (data.soon && data.wa) window.open(data.wa, '_blank', 'noopener');
        return;
      }
      try { localStorage.removeItem(draftKey); } catch {}
      if (data.wa) window.open(data.wa, '_blank', 'noopener');
      if (data.done) location.href = data.done;
    } catch {
      if (errEl) {
        errEl.textContent = 'Network error. Please try again.';
        errEl.hidden = false;
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = submitBtn.dataset.sendLabel || 'Send order on WhatsApp ↗';
      }
    }
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
