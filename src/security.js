import { randomBytes } from 'node:crypto';

// Public demos can open directly and in our own catalogue, including mobile previews.
export const basePolicy = "object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
export function protectMedia(req, res, next) {
  let path;
  try { path = decodeURIComponent(req.path); } catch { return res.sendStatus(400); }
  if (!/^\/examples\//i.test(path) || !/\.(mp4|mov|webm|m4a|mp3|ogg|wav|avif|gif|webp|png|jpe?g|svg|woff2?|ttf|otf|js|css)$/i.test(path)) return next();
  res.set('Cross-Origin-Resource-Policy', 'same-origin');
  res.vary('Sec-Fetch-Site');
  if (['cross-site','same-site'].includes(req.get('Sec-Fetch-Site'))) {
    return res.set('Cache-Control','no-store').sendStatus(403);
  }
  next();
}

// Run after static files. A fresh script nonce is only needed on rendered pages.
export function pagePolicy(req, res, next) {
  if (req.query.k !== undefined) return res.set('Cache-Control', 'no-store').sendStatus(410);
  const privatePage = /^\/(?:admin|api|i|replies|[a-z]{2}\/(?:manage|order\/done))(?:\/|$)/i.test(req.path);
  res.locals.privatePage = privatePage;
  if (privatePage) {
    if (!/^\/i\//i.test(req.path)) res.set('X-Frame-Options', 'DENY');
    res.set({
      'Referrer-Policy': 'same-origin',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    });
  }
  const nonce = randomBytes(18).toString('base64');
  res.locals.nonce = nonce;
  res.set('Content-Security-Policy', [
    res.get('X-Frame-Options') === 'DENY' ? basePolicy.replace("ancestors 'self'", "ancestors 'none'") : basePolicy,
    "default-src 'self'", "script-src 'nonce-" + nonce + "'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:", "media-src 'self' blob: data: https:",
    privatePage ? "connect-src 'self'" : "connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com",
    "form-action 'self'"
  ].join('; '));
  next();
}

// Uploaded documents must never have the storefront's origin or storage permissions.
export function isolateUpload(req, res, preview) {
  res.set('Content-Security-Policy', basePolicy + '; sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');
  res.set('Referrer-Policy', 'no-referrer');
  if (!preview && req.path !== '/' && !/\.(html?|svg)$/i.test(req.path)) {
    // Fonts, module scripts and JSON fetched by a sandboxed page have an opaque origin.
    res.vary('Origin');
    res.vary('Sec-Fetch-Site');
    // Sandboxed invitations omit referrers. Block third-party embeds that identify another site.
    if (['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site'))) {
      if (req.get('Referer') || (req.get('Origin') && req.get('Origin') !== 'null')) return false;
    }
    if (req.get('Origin') === 'null') res.set('Access-Control-Allow-Origin', '*');
  }
  return true;
}
