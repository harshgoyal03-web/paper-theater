import { createHmac } from 'node:crypto';
import { config } from './config.js';
import { safeEq } from './helpers.js';

export const sign = (v) => createHmac('sha256', config.admin.sessionSecret).update(v).digest('hex');

const readCookie = (req, name) => (req.headers.cookie || '')
  .split(/;\s*/)
  .map((c) => c.split('='))
  .find(([k]) => k === name)?.[1];

export function getAdminExp(req) {
  const c = readCookie(req, 'sealed_admin');
  if (!c) return null;
  let raw = '';
  try { raw = decodeURIComponent(c); } catch { return null; }
  const [exp, sig] = raw.split('.');
  return exp && sig && safeEq(sig, sign(exp)) && Number(exp) > Date.now() ? exp : null;
}

export const isAdmin = (req) => !!getAdminExp(req);

export const csrfForExp = (exp) => sign(`csrf:${exp}`).slice(0, 32);

export function adminOnly(req, res, next) {
  const exp = getAdminExp(req);
  if (!exp) return res.redirect('/admin/login');
  res.locals.csrfToken = csrfForExp(exp);
  next();
}

export function sameOriginOk(req) {
  const origin = req.get('origin');
  const referer = req.get('referer');
  const host = req.get('host');
  if (!origin && !referer) return true;
  try {
    const src = new URL(origin || referer);
    return src.host === host;
  } catch {
    return false;
  }
}

export function adminCsrf(req, res, next) {
  if (!sameOriginOk(req)) {
    return res.status(403).redirect('/admin?error=' + encodeURIComponent('Request blocked (origin mismatch). Please refresh and try again.'));
  }
  const exp = getAdminExp(req);
  if (!exp || !safeEq(req.body?.csrf || '', csrfForExp(exp))) {
    return res.status(403).redirect('/admin?error=' + encodeURIComponent('Session expired or invalid form token. Please refresh and try again.'));
  }
  next();
}
