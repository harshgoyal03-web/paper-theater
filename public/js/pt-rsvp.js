/*! Paper Theater RSVP drop-in.
 * Add to ANY invitation website (uploaded here or hosted elsewhere):
 *   <div id="pt-rsvp"></div>   (optional: the form renders here; otherwise a floating RSVP button appears)
 *   <script src="https://YOUR-DOMAIN/js/pt-rsvp.js" data-order="CS-XXXXXX" defer></script>
 * Optional data- attributes on the script: accent, bg, ink, button, button-ink, label.
 */
(() => {
  'use strict';
  const script = document.currentScript || document.querySelector('script[src*="pt-rsvp.js"]');
  if (!script || window.__ptRsvpLoaded) return;
  window.__ptRsvpLoaded = true;
  const origin = new URL(script.src, location.href).origin;
  const code = script.getAttribute('data-order') || ((location.pathname.match(/^\/i\/([^/]+)/) || [])[1] || '');
  if (!code) return;
  const opt = (n, d) => script.getAttribute('data-' + n) || d;
  const C = {
    accent: opt('accent', '#d9b36c'), bg: opt('bg', '#1b0d10'), ink: opt('ink', '#f7ecdc'),
    btn: opt('button', '#8e1b32'), btnInk: opt('button-ink', '#fff6e8'), label: opt('label', 'RSVP'),
  };
  const api = origin + '/api/rsvp/' + encodeURIComponent(code);
  // Sandboxed uploads have no localStorage. Retain edits while this page is open.
  let replyToken = '';
  const tokKey = 'pt_rsvp_' + code;

  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c) n.append(c); });
    return n;
  };

  const CSS = `
.ptr-card{box-sizing:border-box;max-width:560px;margin:0 auto;padding:28px 24px;border-radius:22px;background:${C.bg};color:${C.ink};border:1px solid ${C.accent}55;box-shadow:0 24px 60px #0007;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:left}
.ptr-card *{box-sizing:border-box}
.ptr-h{font:500 30px/1.1 Georgia,'Times New Roman',serif;margin:0 0 6px;text-align:center;color:${C.ink}}
.ptr-s{margin:0 0 18px;text-align:center;font-size:13px;color:${C.ink}b3}
.ptr-f{display:grid;gap:6px;margin:0 0 14px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:${C.accent};font-weight:600}
.ptr-in{width:100%;padding:12px 14px;border-radius:12px;border:1px solid ${C.accent}66;background:#ffffff0d;color:${C.ink};font:16px system-ui,sans-serif;text-transform:none;letter-spacing:0}
.ptr-in:focus{outline:2px solid ${C.accent};outline-offset:1px}
.ptr-in option{color:#222}
textarea.ptr-in{min-height:84px;resize:vertical}
.ptr-radios{display:grid;gap:8px;margin:0 0 16px}
.ptr-pill{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;border:1px solid ${C.accent}55;cursor:pointer;font-size:15px;color:${C.ink}}
.ptr-pill:has(input:checked){background:${C.accent}26;border-color:${C.accent}}
.ptr-pill input{accent-color:${C.accent};width:18px;height:18px}
.ptr-checks{display:grid;gap:8px;margin:0 0 14px}
.ptr-checks label{display:flex;gap:10px;align-items:center;font-size:14px;color:${C.ink};text-transform:none;letter-spacing:0;font-weight:400}
.ptr-checks input{accent-color:${C.accent};width:17px;height:17px}
.ptr-go{width:100%;padding:14px 18px;border:0;border-radius:99px;background:${C.btn};color:${C.btnInk};font:700 15px system-ui,sans-serif;letter-spacing:.04em;cursor:pointer}
.ptr-go[disabled]{opacity:.6;cursor:wait}
.ptr-err{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:#7d1b1b66;color:#ffd7d7;font-size:13px}
.ptr-thanks{text-align:center;padding:10px 0}
.ptr-thanks .ptr-h{margin-bottom:10px}
.ptr-link{margin-top:14px;background:none;border:0;color:${C.accent};text-decoration:underline;font:600 14px system-ui;cursor:pointer}
.ptr-fab{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483000;padding:14px 24px;border:1px solid ${C.accent};border-radius:99px;background:${C.btn};color:${C.btnInk};font:700 14px system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;cursor:pointer;box-shadow:0 14px 34px #0009}
.ptr-ov{position:fixed;inset:0;z-index:2147483001;background:#000000b8;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:24px 14px;backdrop-filter:blur(6px)}
.ptr-ov[hidden]{display:none}
.ptr-x{position:absolute;right:10px;top:10px;width:36px;height:36px;border-radius:50%;border:1px solid ${C.accent}66;background:${C.bg};color:${C.ink};font-size:18px;cursor:pointer;z-index:2}
.ptr-wrap{position:relative;width:100%;max-width:560px;margin:auto}
.ptr-lock{overflow:hidden!important}`;

  function buildCard(cfg, closeFn) {
    const body = el('div');
    const card = el('div', { class: 'ptr-card' },
      el('h3', { class: 'ptr-h', text: cfg.names ? 'Will you join ' + cfg.names + '?' : 'Will you join us?' }),
      el('p', { class: 'ptr-s', text: cfg.replyBy ? 'Kindly reply by ' + cfg.replyBy : 'We would love to celebrate with you.' }),
      body);

    function showForm(prefName) {
      body.textContent = '';
      const err = el('p', { class: 'ptr-err', hidden: '' });
      const form = el('form', { novalidate: '' });
      const name = el('input', { class: 'ptr-in', name: 'name', type: 'text', required: '', maxlength: '100', autocomplete: 'name', placeholder: 'Your full name' });
      if (prefName) name.value = prefName;
      const radios = el('div', { class: 'ptr-radios' },
        [['yes', 'Joyfully accept'], ['no', 'Regretfully decline'], ['maybe', 'Not sure yet']].map(([v, t], i) =>
          el('label', { class: 'ptr-pill' }, el('input', i === 0 ? { type: 'radio', name: 'attending', value: v, checked: '' } : { type: 'radio', name: 'attending', value: v }), el('span', { text: t }))));
      const extras = el('div');
      const field = (label, input) => el('label', { class: 'ptr-f' }, el('span', { text: label }), input);
      const select = (nm, label, list) => field(label, el('select', { class: 'ptr-in', name: nm }, el('option', { value: '', text: 'Choose…' }), list.map((x) => el('option', { value: x, text: x }))));
      if (cfg.companion) extras.append(field('Plus-one name (optional)', el('input', { class: 'ptr-in', name: 'companion', type: 'text', maxlength: '100' })));
      if (cfg.children) extras.append(field('Children joining', el('input', { class: 'ptr-in', name: 'children', type: 'number', min: '0', max: '12', value: '0' })));
      if (cfg.meals && cfg.meals.length) extras.append(select('meal', 'Meal preference', cfg.meals));
      if (cfg.drinks && cfg.drinks.length) extras.append(select('drink', 'Drink preference', cfg.drinks));
      if (cfg.moments && cfg.moments.length > 1) {
        extras.append(el('div', { class: 'ptr-f' }, el('span', { text: 'Which events will you attend?' }),
          el('div', { class: 'ptr-checks' }, cfg.moments.map((m) => el('label', {}, el('input', { type: 'checkbox', name: 'moments', value: m, checked: '' }), el('span', { text: m }))))));
      }
      if (cfg.travel) extras.append(field('Travel plans', el('input', { class: 'ptr-in', name: 'travel', type: 'text', maxlength: '250', placeholder: 'Arrival date / flight / train' })));
      if (cfg.accommodation) extras.append(select('accommodation', 'Need help with a stay?', ['no', 'yes']));
      extras.append(field('Phone or email (optional)', el('input', { class: 'ptr-in', name: 'contact', type: 'text', maxlength: '120' })));
      const go = el('button', { class: 'ptr-go', type: 'submit', text: 'Send reply' });
      form.append(field('Your name', name), el('div', { class: 'ptr-f' }, el('span', { text: 'Will you attend?' })), radios, extras,
        field('A note for the hosts (optional)', el('textarea', { class: 'ptr-in', name: 'note', maxlength: '1000' })), err, go);
      radios.addEventListener('change', () => { extras.hidden = form.querySelector('[name=attending]:checked').value === 'no'; });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const nm = String(fd.get('name') || '').trim();
        err.hidden = true;
        if (!nm) { err.textContent = 'Please enter your name.'; err.hidden = false; name.focus(); return; }
        const payload = {
          name: nm, attending: fd.get('attending') || 'yes', companion: fd.get('companion') || '', children: Number(fd.get('children') || 0),
          meal: fd.get('meal') || '', drink: fd.get('drink') || '', moments: fd.getAll('moments'), travel: fd.get('travel') || '',
          accommodation: fd.get('accommodation') || '', contact: fd.get('contact') || '', note: fd.get('note') || '',
        };
        let tok = replyToken; try { tok = localStorage.getItem(tokKey) || replyToken; } catch (_) {}
        if (tok) payload.token = tok;
        go.disabled = true; go.textContent = 'Sending…';
        try {
          const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error('bad');
          replyToken = j.token || '';
          try { localStorage.setItem(tokKey, replyToken); } catch (_) {}
          showThanks(nm, payload.attending);
        } catch (_) {
          err.textContent = 'We could not send your reply. Please check your connection and try again.';
          err.hidden = false; go.disabled = false; go.textContent = 'Send reply';
        }
      });
      body.append(form);
    }

    function showThanks(nm, att) {
      body.textContent = '';
      const msg = att === 'no' ? 'We will miss you, ' + nm.split(' ')[0] + '. Thank you for letting us know.' : 'Thank you, ' + nm.split(' ')[0] + '! Your reply has been saved.';
      body.append(el('div', { class: 'ptr-thanks' }, el('h3', { class: 'ptr-h', text: msg }),
        el('button', { class: 'ptr-link', type: 'button', text: 'Change my reply' }),
        closeFn ? el('div', {}, el('button', { class: 'ptr-link', type: 'button', text: 'Close' })) : null));
      body.querySelector('.ptr-link').addEventListener('click', () => showForm(nm));
      const closeBtn = body.querySelectorAll('.ptr-link')[1];
      if (closeBtn) closeBtn.addEventListener('click', closeFn);
    }
    showForm('');
    return card;
  }

  function init(cfg) {
    document.head.append(el('style', { text: CSS }));
    const mount = document.querySelector('#pt-rsvp, [data-pt-rsvp-mount]');
    if (mount) { mount.append(buildCard(cfg, null)); return; }
    const ov = el('div', { class: 'ptr-ov', hidden: '' });
    const close = () => { ov.hidden = true; document.documentElement.classList.remove('ptr-lock'); };
    const wrap = el('div', { class: 'ptr-wrap' }, el('button', { class: 'ptr-x', type: 'button', 'aria-label': 'Close', text: '✕' }), buildCard(cfg, close));
    ov.append(wrap);
    wrap.querySelector('.ptr-x').addEventListener('click', close);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    const fab = el('button', { class: 'ptr-fab', type: 'button', text: C.label });
    fab.addEventListener('click', () => { ov.hidden = false; document.documentElement.classList.add('ptr-lock'); });
    document.body.append(fab, ov);
  }

  fetch(api + '/config').then((r) => (r.ok ? r.json() : Promise.reject())).then(init).catch(() => {});
})();
