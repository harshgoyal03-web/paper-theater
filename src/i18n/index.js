import { config, money } from '../config.js';
import en from './en.js';

const dicts = { en };
for (const lang of config.languages) {
  if (lang === 'en') continue;
  try { dicts[lang] = (await import(`./${lang}.js`)).default; } catch { dicts[lang] = {}; }
}

const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function vars() {
  const p = config.packages;
  return {
    brand: config.brand.name,
    email: config.brand.email,
    opening: money(p.opening.price),
    invitation: money(p.invitation.price),
    custom: money(p.custom.price),
  };
}

export function fill(str, extra = {}) {
  if (typeof str !== 'string') return str;
  const v = { ...vars(), ...extra };
  return str.replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m));
}

function deepFill(val, extra) {
  if (typeof val === 'string') return fill(val, extra);
  if (Array.isArray(val)) return val.map((x) => deepFill(x, extra));
  if (val && typeof val === 'object') return Object.fromEntries(Object.entries(val).map(([k, x]) => [k, deepFill(x, extra)]));
  return val;
}

export function translator(lang) {
  const d = dicts[lang] || {};
  const t = (key, extra) => {
    let v = get(d, key);
    if (v === undefined || v === '') v = get(en, key);
    if (v === undefined) return key;
    return deepFill(v, extra);
  };
  return t;
}

export const isLang = (l) => config.languages.includes(l);
