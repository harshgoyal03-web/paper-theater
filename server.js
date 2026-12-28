import { samplePages } from './src/designs.js';
import 'express-async-errors';
import { catalogue } from './src/db.js';
import { mountPreview } from './src/preview.js';
import express from 'express';
import { basePolicy, pagePolicy, protectMedia } from './src/security.js';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './src/config.js';
import { isLang } from './src/i18n/index.js';
import { one, pool } from './src/postgres.js';
import { locals } from './src/helpers.js';
import { mountStorefront } from './src/routes/storefront.js';
import { mountInvitations } from './src/routes/invitations.js';
import { mountApi } from './src/routes/api.js';
import { mountAdmin } from './src/routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 2);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security headers (SAMEORIGIN allows local /examples/.../index.html previews in iframes)
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', basePolicy);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});

const staging = process.env.PT_MODE === 'staging';
if (!['staging','production'].includes(process.env.PT_MODE) ||
    !process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET ||
    (staging && !process.env.PREVIEW_PASSWORD)) throw Error('Missing required server settings');
app.use((req,res,next)=>{
  if (process.env.DYNO && !req.secure) return res.status(403).end();
  next();
});
if (staging) mountPreview(app);

// Redirect www and the direct Heroku hostname to the canonical Cloudflare-fronted domain.
const canonicalAliases = new Set([
  'www.papertheater.studio',
  'papertheater-studio-a58b8a36f621.herokuapp.com',
]);
if (config.publicUrl === 'https://papertheater.studio') {
  app.use((req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') &&
        canonicalAliases.has(req.hostname?.toLowerCase()) && req.originalUrl.startsWith('/') &&
        req.path !== '/health' && !req.path.startsWith('/api/') &&
        !req.path.startsWith('/.well-known/')) {
      return res.redirect(308, config.publicUrl + req.originalUrl);
    }
    next();
  });
}

app.use(compression({ threshold: 1024, filter: (req, res) =>
  (!res.locals.privatePage || res.locals.publicInvite) && !req.headers.range && compression.filter(req, res) }));
app.use(protectMedia);
app.use(express.json({ limit: '200kb', inflate: false }));
app.use(express.urlencoded({ extended: false, limit: '200kb', inflate: false }));

// Static assets with tuned cache lifetimes
const publicDir = path.join(__dirname, 'public');
app.use('/fonts', express.static(path.join(publicDir, 'fonts'), { maxAge: '365d', immutable: true }));
// Old bookmarks resolve to the same current document as the online catalogue.
app.get(/^\/examples\/.*(?:\/|\.html)$/, (req, res, next) => {
  const sample = samplePages.get(req.path.replace(/\/$/, '/index.html'));
  if (!sample) return next();
  if (req.query.v !== sample.version) {
    const query = new URL(req.originalUrl, 'http://localhost').searchParams;
    query.set('v', sample.version);
    return res.set('Cache-Control', 'no-store').redirect(302, req.path + '?' + query);
  }
  res.set('Cache-Control', 'no-cache').type('html').send(sample.html);
});
app.use('/examples', express.static(path.join(publicDir, 'examples'), {
  maxAge: '7d',
  setHeaders(res, file) {
    if (file.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));
app.use('/img', express.static(path.join(publicDir, 'img'), { maxAge: '7d' }));
app.use(express.static(publicDir, { maxAge: '1d' }));

app.use(pagePolicy);

// Health check
app.get('/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (req.query.catalogue === '1') {
      const available = (await catalogue()).length > 0;
      return res.status(available ? 200 : 503).json({ ok: available, db: true, catalogue: available });
    }
    await one('SELECT 1 AS ok');
    res.json({ ok: true, db: true, uptime: Math.round(process.uptime()) });
  } catch {
    res.status(503).json({ ok: false, db: false, error: 'database_unavailable' });
  }
});

// Route modules
mountStorefront(app);
mountInvitations(app);
mountApi(app);
mountAdmin(app);

// 404 fallback
app.use((req, res) => {
  const lang = (req.path.match(/^\/([a-z]{2})\//) || [])[1];
  locals(req, res, isLang(lang) ? lang : 'en');
  res.status(404).render('404', { page: '404' });
});

app.use((err, req, res, next) => {
  console.error('Request failed', err.code || err.name);
  if (res.headersSent) return res.destroy();
  const status = err.status || 500;
  if (req.path.startsWith('/api/') || req.accepts('html') !== 'html') {
    return res.status(status).send('Request could not be completed.');
  }
  try {
    const lang = (req.path.match(/^\/([a-z]{2})\//) || [])[1];
    locals(req, res, isLang(lang) ? lang : 'en');
    res.status(status).render('500', { page: '500' });
  } catch {
    res.status(status).send('Request could not be completed.');
  }
});

export { app };
if (process.env.NODE_ENV !== 'test') startServer();

function startServer() {
  const server = app.listen(config.port, () => {
    console.log(`\n  ✦ ${config.brand.name} is running → http://localhost:${config.port}/en/`);
    console.log('Database connected');
  });

  function shutdown(sig) {
    console.log(`\n  ✦ Received ${sig} — saving database and shutting down cleanly…`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref?.();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
