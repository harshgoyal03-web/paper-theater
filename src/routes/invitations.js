import { isolateUpload } from '../security.js';
import { canPreview, mountAccess, privatePage } from '../auth.js';
import { sendAsset } from '../sites.js';
import { one, all } from '../postgres.js';
import { isLang } from '../i18n/index.js';
import { findDesign, getOrder } from '../db.js';
import { baseUrl, buildIcs, locals, orderInvitation } from '../helpers.js';

export function mountInvitations(app) {
  // Read-only Guest Replies dashboard (Signature / RSVP orders)
  mountAccess(app, '/replies/:code/access/', 'replies', getOrder);
  app.get('/replies/:code', privatePage('replies', getOrder), async (req, res) => {
    locals(req, res, 'en');
    const o = req.order;
    const d = await findDesign(o.design);
    const rsvps = await all(`SELECT guest_name, attending, companion_name, children, meal, drink, moments, travel, accommodation, contact, note, created_at, updated_at FROM rsvps WHERE order_code=$1 ORDER BY created_at DESC`, o.code);
    const pubSlug = o.custom_slug || o.code;
    res.render('replies', {
      o, d, rsvps, page: 'replies',
      guestUrl: `${baseUrl(req)}/i/${pubSlug}/`,
      apiUrl: `/api/manage/${o.code}/rsvps`,
      csvUrl: `/api/manage/${o.code}/rsvps.csv`,
    });
  });

  // Calendar (.ics) download
  app.get('/i/:code/calendar.ics', async (req, res) => {
    const o = await getOrder(req.params.code);
    if (!o || (!o.published && !canPreview(req, o)) || !/^\d{4}-\d{2}-\d{2}$/.test(o.event_date || '')) return res.sendStatus(404);
    res.type('text/calendar')
      .set('Content-Disposition', `attachment; filename="${o.code}.ics"`)
      .send(buildIcs(o));
  });

  // Public invitation route: external URL redirect, hosted custom ZIP site, or built-in renderer
  app.use('/i/:code', async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const rawPath = req.originalUrl.split('?')[0];
    if (req.path === '/' && !rawPath.endsWith('/')) {
      const q = req.originalUrl.slice(rawPath.length);
      return res.redirect(301, `/i/${req.params.code}/` + q);
    }
    const o = await getOrder(req.params.code);
    if (!o) return next();
    if (req.query.k !== undefined) {
      return res.redirect(303, rawPath);
    }
    const preview = !o.published && canPreview(req, o);
    if (o.published) res.locals.publicInvite = true;
    if (!o.published && !preview) {
      const lang = isLang(o.lang) ? o.lang : 'en';
      locals(req, res, lang);
      return res.status(403).render('closed', { page: 'closed' });
    }

    if (o.site_type === 'url' && o.site_url && req.path === '/') {
      return res.redirect(302, o.site_url);
    }

    if (o.site_type === 'zip') {
      if (!isolateUpload(req, res, preview)) return res.sendStatus(403);

      if (req.path === '/' || req.path === '/index.html') {
        const index = await one("SELECT body FROM site_files WHERE order_code=$1 AND name='index.html'",o.code);
        if (!index) return next();
        let html = index.body.toString('utf8');
        if (o.rsvp && !/pt-rsvp\.js/i.test(html)) {
          const tag = `<script src="/js/pt-rsvp.js" data-order="${o.code}" defer></script>`;
          html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${tag}</body>`) : html + tag;
        }
        return res.type('html').send(html);
      }
      let rel = '';
      try { rel = decodeURIComponent(req.path).replace(/^\/+/, ''); } catch { return next(); }
      return sendAsset(req, res, next, o.code, rel, preview);
    }

    if (req.path !== '/') return next();
    const lang = isLang(o.lang) ? o.lang : 'en';
    const t = locals(req, res, lang);
    const d = await findDesign(o.design);
    res.render('invite', { d, inv: orderInvitation(t, o, d), demo: false, code: o.code, preview, page: 'invite' });
  });
}
