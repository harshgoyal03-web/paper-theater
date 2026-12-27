import 'express-async-errors';
import './src/db.js';
import { safeEq } from './src/helpers.js';
import express from 'express';
import exampleRedirects from './src/example-redirects.json' with { type: 'json' };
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
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security headers (SAMEORIGIN allows local /examples/.../index.html previews in iframes)
app.use((req, res, next) => {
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
  if (staging) {
    res.set({'X-Robots-Tag':'noindex, nofollow','Cache-Control':'private, no-store'});
    const expected = 'Basic ' + Buffer.from('preview:' + process.env.PREVIEW_PASSWORD).toString('base64');
    if (!safeEq(req.get('authorization') || '', expected)) {
      return res.status(401).set('WWW-Authenticate','Basic realm="Paper Theater Preview"').end();
    }
    if (!['HEAD','GET','OPTIONS'].includes(req.method) && req.path!=='/admin/login' && req.path!=='/admin/logout') return res.status(403).end();
  }
  next();
});

// Preserve shared invitations, QR codes and query strings on the old address.
// Only enable this on the production domain, leaving local previews independent.
const aliases = new Set(['papertheater.up.railway.app', 'www.papertheater.studio']);
if (config.publicUrl === 'https://papertheater.studio') {
  app.use((req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') &&
        aliases.has(req.hostname?.toLowerCase()) && req.originalUrl.startsWith('/') &&
        req.path !== '/health' && !req.path.startsWith('/api/') &&
        !req.path.startsWith('/.well-known/')) {
      return res.redirect(308, config.publicUrl + req.originalUrl);
    }
    next();
  });
}

app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));

// Static assets with tuned cache lifetimes
const publicDir = path.join(__dirname, 'public');
app.use('/fonts', express.static(path.join(publicDir, 'fonts'), { maxAge: '365d', immutable: true }));
// Old catalogue pages may still request assets by their former URLs.
app.use('/examples', (req, res, next) => {
  const key = req.path.slice(1);
  if (!['GET', 'HEAD'].includes(req.method) || !Object.hasOwn(exampleRedirects, key)) return next();
  res.redirect(308, '/examples/' + exampleRedirects[key] + req.url.slice(req.path.length));
});
app.use('/examples', express.static(path.join(publicDir, 'examples'), {
  maxAge: '7d',
  setHeaders(res, file) {
    if (['temple-of-light', 'pearl-letter'].some(slug =>
      file === path.join(publicDir, 'examples', slug, 'full', 'index.html'))) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));
app.use('/media', express.static(path.join(publicDir, 'media'), { maxAge: '7d' }));
app.use('/img', express.static(path.join(publicDir, 'img'), { maxAge: '7d' }));
app.use(express.static(publicDir, { maxAge: '1d' }));

// Health check
app.get('/health', async (req, res) => {
  try {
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
  res.status(err.status || 500).send('Request could not be completed.');
});

// Start server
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
