import { randomBytes } from 'node:crypto';
import { designs } from './designs.js';
import { one, all, query } from './postgres.js';
import { readFileSync } from 'node:fs';
await query(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
await query(`INSERT INTO design_state (slug,status,position) SELECT * FROM unnest($1::text[], $2::text[], $3::integer[]) ON CONFLICT (slug) DO NOTHING`,
  designs.map(d=>d.slug), designs.map(d=>d.initialStatus || 'soon'), designs.map((d,i)=>d.initialPosition ?? i+1));
const RESERVED_SLUGS = new Set([
  'admin', 'api', 'en', 'es', 'ar', 'ru', 'i', 'replies', 'health',
  'css', 'js', 'img', 'media', 'fonts', 'examples', 'demo', 'manage',
]);

export function cleanSlug(v) {
  const s = String(v || '').trim().toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (!s || s.length < 2 || RESERVED_SLUGS.has(s)) return '';
  return s;
}


export const token = (n = 8) => randomBytes(n).toString('hex');

export async function newOrderCode(design) {
  const prefix = design.split('-').map((p) => p[0]).join('').toUpperCase().slice(0, 3);
  for (;;) {
    const code = `${prefix}-${randomBytes(3).toString('hex').toUpperCase()}`;
    if (!await one(`SELECT 1 FROM orders WHERE code = $1`, code)) return code;
  }
}

export async function catalogue({ includeHidden = false } = {}) {
  const state = Object.fromEntries((await all(`SELECT * FROM design_state`)).map((r) => [r.slug, r]));
  return designs
    .map((d) => ({ ...d, status: state[d.slug]?.status || 'soon', position: state[d.slug]?.position ?? 99, isNew: !!state[d.slug]?.is_new }))
    .filter((d) => includeHidden || d.status !== 'hidden')
    .sort((a, b) => a.position - b.position)
    .map((d, i) => ({ ...d, num: String(i + 1).padStart(2, '0') }));
}

export async function findDesign(slug) {
  return (await catalogue({ includeHidden: true })).find((d) => d.slug === slug);
}

export async function getOrder(codeOrSlug) {
  const raw = String(codeOrSlug || '').trim();
  if (!raw) return null;
  const o = await one(`SELECT * FROM orders WHERE code = $1 OR (custom_slug != '' AND LOWER(custom_slug) = LOWER($2))`, raw, raw);
  if (!o) return null;
  return { ...o, details: safeJson(o.details) };
}

export function safeJson(s, fallback = {}) {
  try { return JSON.parse(s || ''); } catch { return fallback; }
}

