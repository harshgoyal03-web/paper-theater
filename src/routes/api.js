import { one, all, query } from '../postgres.js';
import { optionalDate } from '../retention.js';
import { config } from '../config.js';
import { translator, isLang } from '../i18n/index.js';
import { findDesign, getOrder, newOrderCode, token } from '../db.js';
import { waLink, orderTotal } from '../whatsapp.js';
import { grant, hasGrant, isAdmin, sameOriginOk } from '../auth.js';
import { clip, createRateLimit, csvCell, orderMessage } from '../helpers.js';

const orderLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
const leadLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 60 });
const rsvpLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 30 });
const resolveLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

async function manageAuth(req, res, next) {
  const read = req.method === 'GET' || req.method === 'HEAD';
  if (!read && !sameOriginOk(req)) return res.sendStatus(403);
  const o = await getOrder(req.params.code);
  if (!o || !(hasGrant(req, o, 'manage') || (read && (hasGrant(req, o, 'replies') || isAdmin(req))))) {
    return res.status(404).json({ error: 'not found' });
  }
  if (!['paid', 'in_progress', 'delivered'].includes(o.status)) {
    return res.status(402).json({ error: 'not paid' });
  }
  req.order = o;
  next();
}

export function mountApi(app) {
  app.post('/api/orders', orderLimit, async (req, res) => {
    const b = req.body || {};
    const lang = isLang(b.lang) ? b.lang : 'en';
    const t = translator(lang);
    const pkg = ['opening', 'invitation', 'custom'].includes(b.package) ? b.package : null;
    const d = await findDesign(b.design);
    if (!pkg || !d) return res.status(400).json({ error: t('order.choosePkgFirst') });
    if (d && d.status !== 'live') {
      return res.status(409).json({ error: t('order.soonNotice'), soon: true, wa: waLink(t('wa.notify', { design: d.name })) });
    }
    const nameA = clip(b.nameA, 60);
    const whatsapp = clip(b.whatsapp, 30);
    if (!nameA || !whatsapp || whatsapp.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: t('order.fillRequired') });
    }
    if (!optionalDate(b.date)) return res.status(400).json({ error: 'Invalid event date' });
    const rsvp = Number(config.packages[pkg].rsvp);
    const total = orderTotal(pkg);
    const code = await newOrderCode(d.slug);
    await query(`INSERT INTO orders (code, manage_key, design, package, rsvp, opening_colour, name_a, name_b, age, event_date, email, whatsapp, instagram, brief, total, lang, status, details)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, 'new', $17)`,
      code, token(24), d.slug, pkg, rsvp, clip(b.colour, 120), nameA, clip(b.nameB, 60), clip(b.age, 4),
      clip(b.date, 10), clip(b.email, 120), whatsapp, clip(b.instagram, 60),
      pkg === 'custom' ? clip(b.brief, 2000) : '', total, lang,
      JSON.stringify({ occ: d.occ, questionnaire: { companion: true, children: false }, music: 'template' }),
    );
    const o = await getOrder(code);
    grant(req, res, o, 'receipt');
    res.json({ code, wa: waLink(orderMessage(t, o, d)), done: `/${lang}/order/done/${code}/` });
  });

  app.post('/api/leads', leadLimit, async (req, res) => {
    const b = req.body || {};
    await query(`INSERT INTO leads (kind, design, page, lang) VALUES ($1,$2,$3,$4)`,
      clip(b.kind, 20) || 'question', clip(b.design, 60), clip(b.page, 200), clip(b.lang, 5),
    );
    res.json({ ok: true });
  });

  app.put('/api/manage/:code', manageAuth, async (req, res) => {
    const b = req.body || {};
    const o = req.order;
    const str = (v, n = 300) => clip(v, n);
    const programme = (Array.isArray(b.programme) ? b.programme : [])
      .slice(0, 6)
      .map((m) => ({ title: str(m.title, 80), time: str(m.time, 20), details: str(m.details, 200) }))
      .filter((m) => m.title || m.time || m.details);
    const q = b.questionnaire || {};
    if (![b.date, b.endDate, q.replyBy].every(optionalDate) || (b.endDate && (!b.date || b.endDate < b.date))) {
      return res.status(400).json({ error: 'Invalid event or reply date' });
    }
    const details = {
      clientActivityAt: new Date().toISOString(),
      time: str(b.time, 5), endDate: str(b.endDate, 10), endTime: str(b.endTime, 5),
      venueName: str(b.venueName, 120), venueAddress: str(b.venueAddress, 240),
      mapLink: /^https?:\/\//.test(b.mapLink || '') ? str(b.mapLink, 500) : '',
      message: str(b.message, 1000), programme,
      dress: str(b.dress, 300), gifts: str(b.gifts, 300), children: str(b.children, 300), photos: str(b.photos, 300),
      contactName: str(b.contactName, 80), contactPhone: str(b.contactPhone, 40), faq: str(b.faq, 3000),
      questionnaire: {
        replyBy: str(q.replyBy, 10), companion: !!q.companion, children: !!q.children,
        meal: str(q.meal, 200), drink: str(q.drink, 200), travel: !!q.travel, accommodation: !!q.accommodation,
      },
      music: ['template', 'none', 'custom'].includes(b.music) ? b.music : 'template',
      musicUrl: /^https:\/\//.test(b.musicUrl || '') ? str(b.musicUrl, 500) : '',
    };
    await query(`UPDATE orders SET name_a=$1, name_b=$2, age=$3, event_date=$4, details=(COALESCE(NULLIF(BTRIM(details), ''), '{}')::jsonb || $5::jsonb)::text, updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') WHERE code=$6`, str(b.nameA, 60) || o.name_a, str(b.nameB, 60), str(b.age, 4), str(b.date, 10), JSON.stringify(details), o.code);
    res.json({ ok: true });
  });

  app.post('/api/manage/:code/publish', manageAuth, async (req, res) => {
    const on = req.body?.published ? 1 : 0;
    if (req.order.package === 'opening') return res.status(400).json({ error: 'opening only' });
    await query(`UPDATE orders SET published=$1, details=(COALESCE(NULLIF(BTRIM(details), ''), '{}')::jsonb || jsonb_build_object('clientActivityAt', $3::text))::text, updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') WHERE code=$2`, on, req.order.code, new Date().toISOString());
    res.json({ ok: true, published: !!on });
  });

  app.get('/api/manage/:code/rsvps', manageAuth, async (req, res) => {
    res.json({ rsvps: await all(`SELECT guest_name, attending, companion_name, children, meal, drink, moments, travel, accommodation, contact, note, created_at, updated_at FROM rsvps WHERE order_code=$1 ORDER BY created_at DESC`, req.order.code) });
  });

  app.get('/api/manage/:code/rsvps.csv', manageAuth, async (req, res) => {
    const rows = await all(`SELECT guest_name, attending, companion_name, children, meal, drink, moments, travel, accommodation, contact, note, created_at, updated_at FROM rsvps WHERE order_code=$1 ORDER BY created_at`, req.order.code);
    const cols = ['guest_name', 'attending', 'companion_name', 'children', 'meal', 'drink', 'moments', 'travel', 'accommodation', 'contact', 'note', 'created_at', 'updated_at'];
    const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
    res.type('text/csv').set('Content-Disposition', `attachment; filename="guest-replies-${req.order.code}.csv"`).send(csv);
  });

  app.get('/api/resolve-link', resolveLimit, async (req, res) => {
    const raw = clip(req.query.q, 120);
    if (!raw) return res.json({ ok: false });
    const o = await getOrder(raw);
    if (!o?.published) return res.json({ ok: false });
    res.json({ ok: true, url: `/i/${o.custom_slug || o.code}/` });
  });

  app.options('/api/rsvp/:code/config', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.status(204).end();
  });

  app.get('/api/rsvp/:code/config', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const o = await getOrder(req.params.code);
    if (!o || !o.published || !o.rsvp) return res.status(404).json({ error: 'not found' });
    const det = o.details || {};
    const q = det.questionnaire || {};
    const splitList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
    res.json({
      code: o.code,
      names: [o.name_a, o.name_b].filter(Boolean).join(' & '),
      replyBy: q.replyBy || '',
      companion: !!q.companion,
      children: !!q.children,
      meals: splitList(q.meal),
      drinks: splitList(q.drink),
      moments: (det.programme || []).map((m) => m.title).filter(Boolean),
      travel: !!q.travel,
      accommodation: !!q.accommodation,
    });
  });

  app.options('/api/rsvp/:code', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.post('/api/rsvp/:code', rsvpLimit, async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const o = await getOrder(req.params.code);
    if (!o || !o.published || !o.rsvp) return res.status(404).json({ error: 'not found' });
    const b = req.body || {};
    const name = clip(b.name, 100);
    const attending = ['yes', 'no', 'maybe'].includes(b.attending) ? b.attending : null;
    if (!name || !attending) return res.status(400).json({ error: 'missing' });
    const tok = /^[a-f0-9]{16,32}$/.test(b.token || '') ? b.token : token(10);
    const q = o.details.questionnaire || {};
    const vals = [
      name, attending,
      q.companion ? clip(b.companion, 100) : '',
      q.children ? Math.max(0, Math.min(20, parseInt(b.children, 10) || 0)) : 0,
      clip(b.meal, 100), clip(b.drink, 100),
      clip(Array.isArray(b.moments) ? b.moments.join('; ') : b.moments, 300),
      q.travel ? clip(b.travel, 300) : '',
      q.accommodation ? clip(b.accommodation, 10) : '',
      clip(b.contact, 120), clip(b.note, 1000),
    ];
    await query(`INSERT INTO rsvps (guest_name, attending, companion_name, children, meal, drink, moments, travel, accommodation, contact, note, order_code, token) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      ON CONFLICT (order_code,token) DO UPDATE SET guest_name=EXCLUDED.guest_name, attending=EXCLUDED.attending, companion_name=EXCLUDED.companion_name, children=EXCLUDED.children, meal=EXCLUDED.meal, drink=EXCLUDED.drink, moments=EXCLUDED.moments, travel=EXCLUDED.travel, accommodation=EXCLUDED.accommodation, contact=EXCLUDED.contact, note=EXCLUDED.note, updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS')`, ...vals, o.code, tok);
    res.json({ ok: true, token: tok });
  });
}
