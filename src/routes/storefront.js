import express from 'express';
import path from 'node:path';
import { config } from '../config.js';
import { isLang } from '../i18n/index.js';
import { catalogue, findDesign, getOrder } from '../db.js';
import { baseUrl, locals, orderMessage, safeEq, sampleInvitation } from '../helpers.js';

const page = (view, data = {}) => async (req, res) => res.render(view, { title: null, ...data });

export function mountStorefront(app) {
  app.get('/robots.txt', (req, res) => {
    const origin = baseUrl(req);
    res.type('text/plain').send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      'Disallow: /i/',
      'Disallow: /replies/',
      'Disallow: /en/manage/',
      'Disallow: /es/manage/',
      'Disallow: /ru/manage/',
      'Disallow: /ar/manage/',
      'Disallow: /en/order/done/',
      `Sitemap: ${origin}/sitemap.xml`,
      '',
    ].join('\n'));
  });

  app.get('/sitemap.xml', async (req, res) => {
    const origin = baseUrl(req);
    const items = await catalogue();
    const urls = [
      ...config.languages.map((l) => `/${l}/`),
      '/en/collections/wedding/',
      '/en/collections/birthday/',
      '/en/how-it-works/',
      '/en/faq/',
      '/en/contact/',
      ...items.filter((d) => d.status === 'live').map((d) => `/en/designs/${d.slug}/`),
    ];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((p) => `  <url><loc>${origin}${p}</loc></url>`),
      '</urlset>',
    ].join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
  });

  app.get('/', async (req, res) => {
    const pref = (req.get('accept-language') || '').slice(0, 2).toLowerCase();
    res.redirect(302, `/${isLang(pref) ? pref : config.defaultLanguage}/`);
  });

  const site = express.Router({ mergeParams: true });

  app.use(`/:lang(${config.languages.join('|')})`, async (req, res, next) => {
    if (req.method === 'GET' && !req.path.endsWith('/') && !path.extname(req.path)) {
      const q = req.url.slice(req.path.length);
      return res.redirect(301, req.baseUrl + req.path + '/' + q);
    }
    locals(req, res, req.params.lang);
    next();
  }, site);

  site.get('/', async (req, res) => res.render('home', { designs: await catalogue(), page: 'home' }));

  site.get('/collections/:occ/', async (req, res, next) => {
    const occ = req.params.occ;
    if (!['wedding', 'birthday'].includes(occ)) return next();
    res.render('collection', { occ, designs: (await catalogue()).filter((d) => d.occ === occ), page: 'collection' });
  });

  site.get('/designs/:slug/', async (req, res, next) => {
    const d = await findDesign(req.params.slug);
    if (!d || d.status === 'hidden') return next();
    const related = (await catalogue()).filter((x) => x.slug !== d.slug && x.occ === d.occ).slice(0, 4);
    res.render('design', { d, related, page: 'design' });
  });

  site.get('/order/done/:code/', async (req, res, next) => {
    const o = await getOrder(req.params.code);
    if (!o) return next();
    const d = await findDesign(o.design);
    res.render('done', { o, d, page: 'done', waText: orderMessage(res.locals.t, o, d) });
  });

  site.get('/order/:slug/', async (req, res, next) => {
    const slug = req.params.slug;
    if (slug === 'custom') return res.redirect(res.locals.u('/?package=custom#catalog'));
    const d = await findDesign(slug);
    if (!d || d.status === 'hidden') return next();
    res.render('order', { d, page: 'order' });
  });

  site.get('/how-it-works/', page('how', { page: 'how' }));
  site.get('/contact/', page('contact', { page: 'contact' }));
  site.get('/faq/', page('faq', { page: 'faq' }));
  for (const doc of ['terms', 'privacy', 'refunds']) {
    site.get(`/${doc}/`, page('legal', { doc, page: doc }));
  }
  site.get('/brand/', page('brand', { page: 'brand' }));

  site.get('/demo/:slug/', async (req, res, next) => {
    const d = await findDesign(req.params.slug);
    if (!d) return next();
    if (d.example) return res.redirect(302, d.example.preview);
    res.render('invite', { d, inv: sampleInvitation(res.locals.t, d), demo: true, code: null, page: 'invite' });
  });

  site.get('/manage/:code/', async (req, res) => {
    const o = await getOrder(req.params.code);
    const ok = o && safeEq(o.manage_key, String(req.query.k || ''));
    const d = ok ? await findDesign(o.design) : null;
    const pubSlug = ok ? (o.custom_slug || o.code) : '';
    res.status(ok ? 200 : 404).render('manage', {
      o: ok ? o : null, d, key: req.query.k, page: 'manage',
      guestUrl: ok ? `${baseUrl(req)}/i/${pubSlug}/` : '',
    });
  });
}
