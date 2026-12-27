import { createHmac, randomBytes } from 'node:crypto';
import { config } from './config.js';
import { safeEq } from './helpers.js';

export const sign = (v) => createHmac('sha256', config.admin.sessionSecret).update(v).digest('hex');

const readCookie = (req, name) => (req.headers.cookie || '')
  .split(/;\s*/)
  .map((c) => c.split('='))
  .find(([k]) => k === name)?.[1];

// Admin sessions are intentionally local to the single web process. Restarts sign out admins.
const sessions = new Map();
const nameFor = (req, scope) => (req.secure ? '__Host-' : '') + 'pt_' + scope;
const options = req => ({ httpOnly: true, secure: req.secure, sameSite: 'strict', path: '/' });

export function startAdmin(req, res) {
  const id = randomBytes(32).toString('hex');
  const maxAge = 8 * 60 * 60 * 1000;
  if (sessions.size >= 20) sessions.delete(sessions.keys().next().value);
  sessions.set(id, Date.now() + maxAge);
  res.cookie(nameFor(req, 'admin'), id, { ...options(req), maxAge });
}

export function endAdmin(req, res) {
  sessions.delete(readCookie(req, nameFor(req, 'admin')));
  res.clearCookie(nameFor(req, 'admin'), options(req));
}

export function adminSession(req) {
  const id = readCookie(req, nameFor(req, 'admin'));
  return sessions.get(id) > Date.now() ? id : null;
}

// A read-only link never contains the editing key. Rotating an order key revokes both.
export const editKey = o => sign('manage:' + o.code + ':' + o.manage_key);
export const repliesKey = o => createHmac('sha256', o.manage_key).update('replies:' + o.code).digest('hex');
export function validLink(o, key, scope) {
  if (!o?.manage_key || !key || typeof key !== 'string') return false;
  // Original reply links used the raw key. Accept those only for reading.
  if (scope === 'replies') return safeEq(repliesKey(o), key) || safeEq(o.manage_key, key);
  return scope === 'manage' && safeEq(editKey(o), key);
}

const grantName = (req, o, scope) => nameFor(req, scope + '_' + o.code);
const grantSignature = (o, scope, expires) => sign(['grant', scope, o.code, expires, o.manage_key].join(':'));

export function grant(req, res, o, scope) {
  const maxAge = scope === 'receipt' ? 30 * 60 * 1000 : 8 * 60 * 60 * 1000;
  const expires = Date.now() + maxAge;
  res.cookie(grantName(req, o, scope), expires + '.' + grantSignature(o, scope, expires),
    { ...options(req), maxAge });
}

export function hasGrant(req, o, scope) {
  if (!o?.manage_key) return false;
  const raw = readCookie(req, grantName(req, o, scope));
  if (!raw) return false;
  const [expires, sig] = raw.split('.');
  return Number(expires) > Date.now() && !!sig && safeEq(sig, grantSignature(o, scope, expires));
}

export const canPreview = (req, o) => isAdmin(req) || hasGrant(req, o, 'manage');

export const isAdmin = (req) => !!adminSession(req);

export const csrfForSession = (id) => sign(`csrf:${id}`).slice(0, 32);

export function adminOnly(req, res, next) {
  const id = adminSession(req);
  if (!id) return res.redirect('/admin/login');
  res.locals.csrfToken = csrfForSession(id);
  next();
}

export function sameOriginOk(req) {
  const origin = req.get('origin');
  const referer = req.get('referer');
  const host = req.get('host');
  if (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin') return false;
  if (!origin && !referer) return req.get('sec-fetch-site') === 'same-origin';
  try {
    const src = new URL(origin || referer);
    return src.origin === req.protocol + '://' + host;
  } catch {
    return false;
  }
}

export function adminCsrf(req, res, next) {
  if (!sameOriginOk(req)) {
    return res.status(403).send('Please refresh the admin page and try again.');
  }
  const id = adminSession(req);
  if (!id || !safeEq(req.body?.csrf || '', csrfForSession(id))) {
    return res.status(403).send('Please refresh the admin page and try again.');
  }
  next();
}

// The key in a new link stays in its fragment until exchanged over a same-origin POST.
// Old query links still work, but redirect to a clean address before rendering the page.
export function privatePage(scope, load) {
  return async (req, res, next) => {
    const o = await load(req.params.code);
    if (validLink(o, req.query.k, scope)) {
      grant(req, res, o, scope);
      return res.redirect(303, req.originalUrl.split('?')[0]);
    }
    if (!hasGrant(req, o, scope)) return res.status(404).send('Please open your private link again.');
    req.order = o;
    next();
  };
}

export function mountAccess(router, route, scope, load) {
  router.get(route, (req, res) => res.render('access'));
  router.post(route, async (req, res) => {
    if (!sameOriginOk(req)) return res.sendStatus(403);
    const o = await load(req.params.code);
    if (!validLink(o, req.body?.k, scope)) return res.sendStatus(404);
    grant(req, res, o, scope);
    res.sendStatus(204);
  });
}
