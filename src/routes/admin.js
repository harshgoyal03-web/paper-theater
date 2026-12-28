import { replaceSite } from '../sites.js';
import { backup } from '../backup.js';
import { one, all, query } from '../postgres.js';
import express from 'express';
import os from 'node:os';
import path from 'node:path';
import { rmSync, mkdtempSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { config } from '../config.js';
import { translator } from '../i18n/index.js';
import { catalogue, findDesign, getOrder, newOrderCode, token, cleanSlug, safeJson } from '../db.js';
import { evaluateRetention, optionalDate, todayIst } from '../retention.js';
import { isZip, extractSite, saveSingleHtml } from '../zip.js';
import { orderTotal } from '../whatsapp.js';
import { adminCsrf, adminOnly, adminSession, csrfForSession, editKey, endAdmin, repliesKey, sameOriginOk, startAdmin } from '../auth.js';
import { VALID_STATUSES, baseUrl, clip, createRateLimit, csvCell, locals, safeBackQuery, safeEq } from '../helpers.js';

const loginLimit = createRateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

export function mountAdmin(app) {
  app.use('/admin', async (req, res, next) => { locals(req, res, 'en'); next(); });

  app.get('/admin/login', async (req, res) => res.render('admin/login', { error: null }));

  app.post('/admin/login', loginLimit, async (req, res) => {
    if (!sameOriginOk(req)) {
      return res.status(403).render('admin/login', { error: 'Request blocked. Please reload this page and sign in again.' });
    }
    if (typeof req.body?.password !== 'string' || !safeEq(req.body.password, config.admin.password)) {
      return res.status(401).render('admin/login', { error: 'Wrong password' });
    }
    startAdmin(req, res);
    res.redirect('/admin');
  });

  app.post('/admin/logout', adminOnly, adminCsrf, async (req, res) => {
    endAdmin(req, res);
    res.redirect('/admin/login');
  });

  app.get('/admin', adminOnly, async (req, res) => {
    const status = VALID_STATUSES.includes(req.query.status || '') ? req.query.status : '';
    const selected = typeof req.query.order === 'string' ? req.query.order.slice(0, 120) : '';
    const where = selected ? 'WHERE o.code=$1' : status ? 'WHERE o.status=$1' : '';
    const orders = await all(`SELECT o.*, (SELECT COUNT(*) FROM rsvps r WHERE r.order_code=o.code) AS replies
      FROM orders o ${where} ORDER BY id DESC LIMIT 300`, ...(where ? [selected || status] : []));

    // Scan independent of the visible list. Discard each batch's details after evaluation.
    const now = Date.now();
    const retention = evaluateRetention([], { now });
    let before = null;
    do {
      const rows = await all(`SELECT id, code, status, published, event_date, created_at, approved_at, paid_at, details
        FROM orders WHERE ($1::integer IS NULL OR id < $1) ORDER BY id DESC LIMIT 500`, before);
      evaluateRetention(rows, { now, report: retention });
      before = rows.length === 500 ? rows.at(-1).id : null;
    } while (before !== null);
    const counts = Object.fromEntries((await all(`SELECT status, COUNT(*) n FROM orders GROUP BY status`)).map((r) => [r.status, r.n]));
    const leads = await all(`SELECT kind, design, COUNT(*) n, MAX(created_at) last FROM leads GROUP BY kind, design ORDER BY last DESC LIMIT 50`);
    let dbBytes = 0;
    try { dbBytes = Number((await one(`SELECT pg_database_size(current_database()) AS bytes`))?.bytes || 0); } catch {}
    const stats = {
      totalOrders: (await one(`SELECT COUNT(*) n FROM orders`)).n,
      paidRevenue: (await one(`SELECT COALESCE(SUM(total), 0) s FROM orders WHERE status IN ('paid','in_progress','delivered')`)).s,
      totalRsvps: (await one(`SELECT COUNT(*) n FROM rsvps`)).n,
      totalLeads: (await one(`SELECT COUNT(*) n FROM leads`)).n,
      dbMb: (dbBytes / (1024 * 1024)).toFixed(1),
      dbPct: Math.min(100, Math.round((dbBytes / 850000000) * 100)),
    };
    const designs = await catalogue({ includeHidden: true });
    res.render('admin/index', {
      t: translator('en'), orders, counts, status, leads, stats, retention, safeJson, selected, today: todayIst(),
      designs, editKey, repliesKey, base: baseUrl(req), findDesign: slug => designs.find(d=>d.slug===slug),
      notice: req.query.saved ? String(req.query.saved).slice(0, 140) : '',
      error: req.query.error ? String(req.query.error).slice(0, 200) : '',
    });
  });

  // Exports & backups
  app.get('/admin/export/orders.csv', adminOnly, async (req, res) => {
    const cols = ['code', 'custom_slug', 'site_type', 'site_url', 'status', 'design', 'package', 'rsvp', 'name_a', 'name_b', 'age', 'event_date', 'whatsapp', 'email', 'instagram', 'opening_colour', 'brief', 'total', 'lang', 'published', 'opening_ready', 'approved_at', 'paid_at', 'admin_note', 'created_at', 'updated_at'];
    const rows = await all(`SELECT ${cols.join(', ')} FROM orders ORDER BY id DESC`);
    const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
    const stamp = new Date().toISOString().slice(0, 10);
    res.type('text/csv').set('Content-Disposition', `attachment; filename="paper-theater-orders-${stamp}.csv"`).send(csv);
  });

  app.get('/admin/export/rsvps.csv', adminOnly, async (req, res) => {
    const cols = ['order_code', 'guest_name', 'attending', 'companion_name', 'children', 'meal', 'drink', 'moments', 'travel', 'accommodation', 'contact', 'note', 'created_at', 'updated_at'];
    const rows = await all(`SELECT ${cols.join(', ')} FROM rsvps ORDER BY created_at DESC`);
    const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
    const stamp = new Date().toISOString().slice(0, 10);
    res.type('text/csv').set('Content-Disposition', `attachment; filename="paper-theater-rsvps-${stamp}.csv"`).send(csv);
  });

  app.get('/admin/export/leads.csv', adminOnly, async (req, res) => {
    const cols = ['id', 'kind', 'design', 'page', 'lang', 'created_at'];
    const rows = await all(`SELECT ${cols.join(', ')} FROM leads ORDER BY id DESC`);
    const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
    const stamp = new Date().toISOString().slice(0, 10);
    res.type('text/csv').set('Content-Disposition', `attachment; filename="paper-theater-leads-${stamp}.csv"`).send(csv);
  });

  app.get('/admin/export/backup.db', adminOnly, async (req, res) => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const tmpFile = path.join(os.tmpdir(), `paper-theater-backup-${token(6)}.db`);
    try {
      await backup(tmpFile);
      res.download(tmpFile, `paper-theater-backup-${stamp}.db`, () => {
        unlink(tmpFile).catch(() => {});
      });
    } catch {
      unlink(tmpFile).catch(() => {});
      res.redirect('/admin?error=' + encodeURIComponent('Could not create database backup right now. Please try again.'));
    }
  });

  // Orders management
  app.post('/admin/orders/quick', adminOnly, adminCsrf, async (req, res) => {
    const b = req.body || {};
    const d = await findDesign(b.design) || (await catalogue({ includeHidden: true }))[0];
    const pkg = ['opening', 'invitation', 'custom'].includes(b.package) ? b.package : 'custom';
    const nameA = clip(b.nameA, 60);
    if (!nameA || !d) return res.redirect('/admin?error=' + encodeURIComponent('Enter at least one name to generate links.'));
    const rawSlug = clip(b.custom_slug, 60);
    const customSlug = rawSlug ? cleanSlug(rawSlug) : '';
    if (rawSlug && !customSlug) {
      return res.redirect('/admin?error=' + encodeURIComponent('Custom link name must use letters, numbers, or hyphens (at least 2 characters, e.g. riya-aarav).'));
    }
    if (customSlug && await getOrder(customSlug)) {
      return res.redirect('/admin?error=' + encodeURIComponent(`The custom link "${customSlug}" is already in use. Choose another name.`));
    }
    const nameB = clip(b.nameB, 60);
    if (!optionalDate(b.date)) return res.redirect('/admin?error=Invalid%20event%20date');
    const eventDate = b.date || '';
    const whatsapp = clip(b.whatsapp, 30);
    const rsvp = pkg === 'custom' ? 1 : (b.enable_rsvp ? 1 : Number(config.packages[pkg].rsvp));
    const total = orderTotal(pkg);
    const code = await newOrderCode(d.slug);
    const key = token(24);
    const nowIso = new Date().toISOString();
    await query(`INSERT INTO orders (code, custom_slug, manage_key, design, package, rsvp, name_a, name_b, event_date, whatsapp, total, lang, status, published, approved_at, paid_at, details)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, 'en', 'paid', $12, $13, to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS'), $14)`,
      code, customSlug, key, d.slug, pkg, rsvp, nameA, nameB, eventDate, whatsapp, total,
      pkg === 'opening' ? 0 : 1, nowIso,
      JSON.stringify({
        occ: d.occ,
        questionnaire: {
          companion: true, children: true,
          meal: 'Vegetarian, Jain, Non-Vegetarian',
          drink: 'Mocktails, Cocktails, Soft Drinks',
          travel: true, accommodation: true,
        },
        music: 'template',
      }),
    );
    res.redirect('/admin?saved=' + encodeURIComponent(`Client links created for ${nameA}${nameB ? ' & ' + nameB : ''} — Order ${code}${customSlug ? ' (/i/' + customSlug + '/)' : ''} is live!`) + '#orders');
  });

  app.post('/admin/orders/:code/reset-links', adminOnly, adminCsrf, async (req, res) => {
    await query('UPDATE orders SET manage_key=$1 WHERE code=$2', token(24), req.params.code);
    res.redirect(303, '/admin?saved=' + encodeURIComponent('Private links replaced. Share the new links with the client.') + '#orders');
  });

  app.post('/admin/orders/:code/slug', adminOnly, adminCsrf, async (req, res) => {
    const o = await getOrder(req.params.code);
    if (!o) return res.redirect('/admin?error=' + encodeURIComponent('Order not found.'));
    const raw = clip(req.body.custom_slug, 60);
    const slug = raw ? cleanSlug(raw) : '';
    if (raw && !slug) {
      return res.redirect('/admin?error=' + encodeURIComponent('Custom link name must use letters, numbers, or hyphens (2–48 chars).') + '#orders');
    }
    if (slug) {
      const clash = await getOrder(slug);
      if (clash && clash.code !== o.code) {
        return res.redirect('/admin?error=' + encodeURIComponent(`The custom link "${slug}" is already used by order ${clash.code}.`) + '#orders');
      }
    }
    await query(`UPDATE orders SET custom_slug=$1, updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') WHERE code=$2`, slug, o.code);
    res.redirect('/admin?saved=' + encodeURIComponent(slug ? `Custom link updated: /i/${slug}/` : `Custom link cleared for ${o.code}.`) + '#orders');
  });

  app.post('/admin/orders/:code/site-url', adminOnly, adminCsrf, async (req, res) => {
    const o = await getOrder(req.params.code);
    if (!o) return res.redirect('/admin?error=' + encodeURIComponent('Order not found.'));
    if (req.body.action === 'clear') {

      await replaceSite(o.code, '');
      return res.redirect('/admin?saved=' + encodeURIComponent(`Detached custom website from ${o.code}.`) + '#orders');
    }
    const url = clip(req.body.site_url, 500);
    if (!/^https?:\/\/.+/i.test(url)) {
      return res.redirect('/admin?error=' + encodeURIComponent('Enter a full website URL starting with https://') + '#orders');
    }

    await replaceSite(o.code, 'url', url);
    res.redirect('/admin?saved=' + encodeURIComponent(`External website linked to ${o.code}.`) + '#orders');
  });

  app.post('/admin/orders/:code/site-upload', (req, res, next) => {
    const id = adminSession(req);
    if (!id) return res.status(401).json({ error: 'Not signed in.' });
    if (!sameOriginOk(req) || !safeEq(req.get('x-csrf-token') || '', csrfForSession(id))) {
      return res.status(403).json({ error: 'Session expired. Refresh the page and try again.' });
    }
    next();
  }, express.raw({ type: () => true, limit: '50mb', inflate: false }), async (req, res) => {
    const o = await getOrder(req.params.code);
    if (!o) return res.status(404).json({ error: 'Order not found.' });
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!buf.length) return res.status(400).json({ error: 'Please select a ZIP or HTML file to upload.' });
    const dest = mkdtempSync(path.join(os.tmpdir(), 'pt-upload-'));
    try {
      const info = isZip(buf) ? extractSite(buf, dest) : saveSingleHtml(buf.toString('utf8'), dest);
      await replaceSite(o.code, 'zip', '', dest);
      res.json({ ok: true, count: info.count, bytes: info.bytes, url: `/i/${o.custom_slug || o.code}/` });
    } catch (err) {
      res.status(400).json({ error: err.message === 'Upload storage full' ? err.message : 'Could not save this site. Check the file and try again.' });
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
  });

  app.post('/admin/orders/:code', adminOnly, adminCsrf, async (req, res) => {
    const o = await getOrder(req.params.code);
    const back = safeBackQuery(req.body.back);
    const sep = back ? '&' : '?';
    if (!o) return res.redirect('/admin' + back);
    const b = req.body;
    const status = VALID_STATUSES.includes(b.status) ? b.status : o.status;
    if (status === 'awaiting_payment' && !o.approved_at && !b.final_approval) {
      return res.redirect(`/admin${back}${sep}error=` + encodeURIComponent(`Order ${o.code}: Tick "Customer approved the final design on WhatsApp" before setting awaiting payment.`));
    }
    if (['paid', 'in_progress', 'delivered'].includes(status) && !o.approved_at && !o.paid_at) {
      return res.redirect(`/admin${back}${sep}error=` + encodeURIComponent(`Order ${o.code}: Save final design approval before marking payment or delivery.`));
    }
    const approval = ['new', 'awaiting_approval', 'cancelled'].includes(status) ? null
      : o.approved_at || (b.final_approval ? new Date().toISOString() : null);
    const patch = {};
    for (const [field, key] of Object.entries({
      retain_until: 'retainUntil', open_until: 'openUntil', last_contact: 'lastContact',
    })) {
      if (!(field in b)) continue;
      const date = b[field];
      if (!optionalDate(date) || (field === 'last_contact' && date > todayIst())) {
        return res.redirect(`/admin${back}${sep}error=` + encodeURIComponent(
          `Order ${o.code}: Use a valid date. Last contact cannot be in the future.`));
      }
      patch[key] = date;
    }
    // Merge only these keys into the current row so a concurrent client edit survives.
    await query(`UPDATE orders SET approved_at=$1, status=$2, opening_ready=$3, admin_note=$4, details=(COALESCE(NULLIF(BTRIM(details), ''), '{}')::jsonb || $5::jsonb)::text, paid_at=CASE WHEN $6::text IN ('paid','in_progress','delivered') AND paid_at IS NULL THEN to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') ELSE paid_at END, updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') WHERE code=$7`, approval, status, b.opening_ready ? 1 : 0, clip(b.admin_note, 2000), JSON.stringify(patch), status, o.code);
    res.redirect(`/admin${back}${sep}saved=` + encodeURIComponent(`Order ${o.code} updated (${status}).`));
  });

  app.post('/admin/orders/:code/delete', adminOnly, adminCsrf, async (req, res) => {
    const o = await getOrder(req.params.code);
    if (o) {

      await query(`DELETE FROM orders WHERE code=$1`, o.code);
    }
    res.redirect('/admin?saved=' + encodeURIComponent(`Order ${req.params.code} deleted.`));
  });

  // Catalogue manager
  app.post('/admin/designs/:slug', adminOnly, adminCsrf, async (req, res) => {
    const s = req.body.status === 'live' ? 'live' : 'hidden';
    await query(`UPDATE design_state SET status=$1, position=$2, is_new=$3 WHERE slug=$4`, s, parseInt(req.body.position, 10) || 0, req.body.is_new ? 1 : 0, req.params.slug);
    res.redirect('/admin?saved=' + encodeURIComponent(`Design "${req.params.slug}" updated (${s}).`) + '#designs');
  });

  app.post('/admin/designs-bulk', adminOnly, adminCsrf, async (req, res) => {
    await query(`UPDATE design_state SET status='live' WHERE status != 'hidden'`);
    res.redirect('/admin?saved=' + encodeURIComponent('All non-hidden designs set to live.') + '#designs');
  });
}
