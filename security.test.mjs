// Loopback only. Never connect tests to Postgres or use real orders or credentials.
import { registerHooks } from 'node:module';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { designs, samplePages } from './src/designs.js';
import { checkRetention } from './test/retention.mjs';

delete process.env.DATABASE_URL;
delete process.env.DYNO;
delete process.env.INSTAGRAM;
Object.assign(process.env, {
  NODE_ENV: 'test', PT_MODE: 'production', PUBLIC_URL: 'https://papertheater.studio',
  SESSION_SECRET: randomBytes(32).toString('hex'), ADMIN_PASSWORD: randomBytes(24).toString('hex')
});

const order = {
  code: 'TEST', name_a: 'Guest', name_b: 'Test', whatsapp: '0000000000', lang: 'en',
  package: 'custom', rsvp: 1, published: 1, design: 'pearl-letter', status: 'paid',
  event_date: '2030-02-01', created_at: '2026-12-01', paid_at: '2026-12-01 10:00:00', total: 2499,
  details: '{}', manage_key: randomBytes(24).toString('hex')
};

const pg = new URL('./src/postgres.js', import.meta.url).href;
registerHooks({
  load(url, context, next) {
    if (url !== pg) return next(url, context);
    return { shortCircuit: true, format: 'module', source: `
      const o = ${JSON.stringify(order)};
      const history = Array.from({length:501}, (_, i) => i === 500
        ? {...o, id:1, code:'ARCHIVED', status:'new', published:0, paid_at:null, created_at:'2020-01-01 00:00:00'}
        : i ? {...o, id:501-i, code:'PAID'+i} : Object.assign(o, {id:501}));
      let emptyCatalogue = false;
      export function setEmpty(value) { emptyCatalogue = value; }
      let large = false;
      export function useHistory(value) { large = value; }
      export const pool = {};
      export { transaction } from '${new URL('./test/recovery.mjs',import.meta.url).href}';
      export async function query(sql, ...args) {
        if (sql.startsWith('UPDATE orders SET manage_key')) o.manage_key = args[0];
        if (sql.startsWith('UPDATE orders SET approved_at') || sql.startsWith('UPDATE orders SET name_a')) {
          if (!sql.includes('::jsonb || $5::jsonb')) throw Error('Expected an atomic details merge');
          o.details = JSON.stringify({...JSON.parse(o.details || '{}'), ...JSON.parse(args[4])});
        }
        if (sql.startsWith('UPDATE orders SET published=')) {
          o.published = args[0];
          o.details = JSON.stringify({...JSON.parse(o.details || '{}'), clientActivityAt: args[2]});
        }
        if (sql.startsWith('INSERT INTO orders')) { o.code = args[0]; o.manage_key = args[1]; }
      }
      export async function all(sql, param) {
        const orders = large ? history : [o];
        if (sql.includes('SELECT o.*')) return orders.filter(row =>
          sql.includes('WHERE o.code=') ? row.code === param :
          sql.includes('WHERE o.status=') ? row.status === param : true).slice(0,300);
        if (sql.startsWith('SELECT id, code, status')) return orders
          .filter(row => param == null || row.id < param).slice(0,500);
        if (sql.includes('FROM design_state')) return emptyCatalogue ? [] : ${JSON.stringify(designs.map(d => d.slug))}.map(slug => ({slug, status:'live'}));
        if (sql.includes('FROM rsvps WHERE')) return [{guest_name:'A & B <Guest>', attending:'yes'}];
        return [];
      }
      export async function one(sql, code) {
        if (sql.startsWith('SELECT 1 FROM orders')) return;
        if (sql.startsWith('SELECT body')) return {body:Buffer.from('<html><body>Example</body></html>')};
        if (sql.startsWith('SELECT * FROM orders')) {
          if (code === 'draft') return {...o, code, published:0};
          if (code === 'upload') return {...o, code, site_type:'zip'};
          return code === o.code ? o : undefined;
        }
        return {n:0, s:0};
      }
    ` };
  }
});

const { app } = await import('./server.js');
const { editKey, repliesKey } = await import('./src/auth.js');
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
let requests = 0;
async function request(path, expected, { cookie, data, headers = {}, method } = {}) {
  if (cookie) headers.cookie = cookie;
  if (data) headers.origin = origin;
  const res = await fetch(origin + path, {
    method: method || (data ? 'POST' : 'GET'), headers, redirect: 'manual',
    body: data && new URLSearchParams(data), signal: AbortSignal.timeout(4000)
  });
  assert.equal(res.status, expected, path.split('?')[0] + ' returned ' + res.status);
  requests++;
  return res;
}
function cookieOf(res) {
  const value = res.headers.get('set-cookie');
  assert.match(value, /HttpOnly.*SameSite=Strict/);
  return value.split(';')[0];
}
async function page(path, cookie) {
  const res = await request(path, 200, {cookie});
  const html = await res.text();
  const policy = res.headers.get('content-security-policy');
  const nonce = policy.match(/'nonce-([^']+)'/)[1];
  for (const tag of html.matchAll(/<script\b[^>]*>/gi)) assert(tag[0].includes('nonce="' + nonce + '"'), path);
  if (path !== '/en/') {
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert.match(res.headers.get('x-robots-tag'), /noindex/);
    assert(!html.includes('cloudflareinsights.com'));
    assert(!html.includes(order.manage_key));
  }
  return html;
}

try {
  if (process.argv.includes('--browser')) await (await import('./test/phase1.mjs')).browserTest(origin);
  if (process.argv.includes('--traffic')) await (await import('./test/phase1.mjs')).traffic(origin);
  const { checkRecovery } = await import('./test/recovery.mjs');
  await checkRecovery((await import('./src/backup.js')).backup);
  checkRetention();
  const health = await request('/health', 200);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.equal((await health.json()).db, true);
  const { setEmpty } = await import('./src/postgres.js');
  assert.deepEqual(await (await request('/health?catalogue=1', 200)).json(), {ok:true, db:true, catalogue:true});
  setEmpty(true);
  assert.deepEqual(await (await request('/health?catalogue=1', 503)).json(), {ok:false, db:true, catalogue:false});
  setEmpty(false);
  const storefront = await page('/en/');
  const profile = 'https://instagram.com/_papertheater';
  assert(storefront.includes('"sameAs":["' + profile + '"]'));
  const contact = await request('/en/contact/', 200);
  for (const html of [storefront, await contact.text()]) {
    assert(html.includes('href="' + profile + '"'));
    assert(html.includes('@_papertheater'));
  }
  assert.equal((storefront.match(/class="mag-card"/g) || []).length, designs.length);
  assert(!/data-f=|data-style="Contemporary"|collections\/birthday/.test(storefront));
  // Render the actual checkout template. Compiling EJS alone misses undefined locals.
  const { config } = await import('./src/config.js');
  for (const d of designs) {
    for (const lang of config.languages) {
      for (const pkg of Object.keys(config.packages)) {
        const url = '/' + lang + '/order/' + d.slug + '/?package=' + pkg;
        const html = await (await request(url, 200)).text();
        assert(html.includes('id="orderForm"') && html.includes('data-design="' + d.slug + '"'), url);
        assert(html.includes('name="package" value="' + pkg + '" checked'), url);
        assert(html.includes('data-send-label="') && html.includes('id="mobileSubmitBtn"'), url);
      }
    }
  }
  const pdpRes = await request('/en/designs/ananya-kabir/', 200);
  const pdpHtml = await pdpRes.text();
  assert(pdpHtml.includes('rel="preload" as="image" href="/examples/ananya-kabir/media/film-ruby-first.jpg" fetchpriority="high"'));
  assert(pdpHtml.includes('data-poster="/examples/vivienne-julian/full/media/cover-v5-first.jpg"'));
  await request('/en/collections/birthday/', 404);
  await request('/en/designs/ivory-plume/', 404);
  await request('/examples/ananya-kabir/opening.mp4', 404);
  const home = await request('/en/', 200, {headers:{'accept-encoding':'gzip'}});
  assert.equal(home.headers.get('content-encoding'),'gzip');
  await home.arrayBuffer();
  await page('/admin/login');
  await request('/admin/orders/TEST/site-upload', 401, {method:'POST'});
  const login = await request('/admin/login', 302, {data:{password:process.env.ADMIN_PASSWORD}});
  const admin = cookieOf(login);
  await request('/admin/orders/TEST/site-upload', 403, {cookie:admin, method:'POST'});
  const dashboard = await page('/admin', admin);
  assert(dashboard.includes(editKey(order)) && dashboard.includes(repliesKey(order)));
  assert(dashboard.includes('Retention policy dry-run preview') && !dashboard.includes('Set All Coming Soon'));
  const csrf = dashboard.match(/name="csrf" value="([^"]+)"/)[1];
  const { useHistory } = await import('./src/postgres.js');
  useHistory(true);
  for (const path of ['/admin', '/admin?status=paid']) {
    const large = await page(path, admin);
    assert(large.includes('Reviewing all 501 orders') && large.includes('/admin?order=ARCHIVED#orders'));
    assert(!large.includes('action="/admin/orders/ARCHIVED"'));
  }
  const archived = await page('/admin?order=ARCHIVED', admin);
  assert(archived.includes('action="/admin/orders/ARCHIVED"') && !archived.includes('action="/admin/orders/TEST"'));
  useHistory(false);
  const saveDates = data => request('/admin/orders/TEST', 302, {cookie:admin, data:{csrf, status:'paid', ...data}});
  for (const bad of [{retain_until:'2027-02-30'}, {open_until:'2030-01-01x'}, {last_contact:'2999-12-12'}]) {
    assert.match((await saveDates(bad)).headers.get('location'), /error=/);
  }
  await saveDates({retain_until:'2031-03-15', open_until:'2030-03-16', last_contact:'2026-01-01'});
  const afterExt = await page('/admin', admin);
  assert(afterExt.includes('name="retain_until" class="adm-in" value="2031-03-15"'));
  assert(afterExt.includes('name="open_until" class="adm-in" value="2030-03-16"'));
  await saveDates({open_until:''});
  await request('/api/orders', 400, {data:{nameA:'Test', whatsapp:'0000000000', package:'custom', design:'pearl-letter', date:'2027-02-29'}});

  await request('/i/draft/calendar.ics', 404);
  await request('/i/draft/', 403);
  await request('/i/TEST/calendar.ics', 200);
  await page('/i/TEST/');
  const uploaded = await request('/i/upload/', 200);
  const sandbox = uploaded.headers.get('content-security-policy');
  assert(sandbox.includes('sandbox allow-scripts') && !sandbox.includes('allow-same-origin'));
  assert((await uploaded.text()).includes('pt-rsvp.js'));
  await request('/api/rsvp/TEST', 200, {data:{name:'Test', attending:'yes'}});

  const read = '/replies/TEST/', manage = '/en/manage/TEST/';
  await request(read, 404);
  await page(read + 'access/');
  await request(read + '?k=' + order.manage_key, 410);
  await request(read + 'access/', 404, {data:{k:order.manage_key}});
  const viewer = cookieOf(await request(read + 'access/', 204, {data:{k:repliesKey(order)}}));
  const replies = await page(read, viewer);
  assert(replies.includes('&lt;Guest&gt;'));
  await request('/api/manage/TEST/rsvps', 200, {cookie:viewer});
  await request('/api/manage/TEST/rsvps.csv', 200, {cookie:viewer});
  await request(manage, 404, {cookie:viewer});
  await request('/api/manage/TEST', 404, {cookie:viewer, method:'PUT', data:{nameA:'Guest'}});
  await request(manage + 'access/', 404, {data:{k:order.manage_key}});
  const editor = cookieOf(await request(manage + 'access/', 204, {data:{k:editKey(order)}}));
  await page(manage, editor);
  await request('/api/manage/TEST', 200, {cookie:editor, method:'PUT', data:{nameA:'Guest'}});
  await request('/api/manage/TEST/publish', 200, {cookie:editor, data:{published:'1'}});
  await request('/api/manage/TEST', 400, {cookie:editor, method:'PUT', data:{date:'2027-02-02', endDate:'2027-02-01'}});
  const preserved = await page('/admin', admin);
  assert(preserved.includes('value="2031-03-15"') && preserved.includes('value="2026-01-01"') && !preserved.includes('value="2030-03-16"'));
  await request('/admin/orders/TEST/reset-links', 303, {cookie:admin, data:{csrf}});
  await request(read, 404, {cookie:viewer});
  await request(manage, 404, {cookie:editor});
  await request(read + 'access/', 404, {data:{k:repliesKey(order)}});
  await page('/i/TEST/');
  await request('/admin/logout', 302, {cookie:admin, data:{csrf}});
  await request('/admin', 302, {cookie:admin});
  const receipt = await request('/api/orders', 200, {data:{
    nameA:'Test', whatsapp:'0000000000', package:'custom', design:'pearl-letter'
  }});
  const {done} = await receipt.json();
  await request(done, 404);
  await page(done, cookieOf(receipt));

  for (const {example} of designs.filter(d => d.example)) {
    for (const url of new Set([example.url, example.preview])) {
      const res = await request(url, 200);
      const address = new URL(url, origin);
      const html = await res.text();
      assert.match(html, /shared\/catalogue\.js\?v=[a-f0-9]{12}/);
      assert.equal(html, samplePages.get(address.pathname.replace(/\/$/, '/index.html')).html);
      assert.equal(res.headers.get('cache-control'), 'no-cache');
      for (const version of ['', '&v=old']) {
        const legacy = new URL(address);
        legacy.searchParams.delete('v');
        legacy.searchParams.set('g', 'Test');
        const stale = await request(legacy.pathname + legacy.search + version, 302);
        const link = new URL(stale.headers.get('location'), origin);
        assert.equal(link.searchParams.get('v'), address.searchParams.get('v'));
        assert.equal(link.searchParams.get('g'), 'Test');
        assert.equal(link.searchParams.get('preview'), address.searchParams.get('preview'));
        assert.equal(link.pathname, address.pathname);
        assert.equal(stale.headers.get('cache-control'), 'no-store');
      }
    }
  }
  const exampleVideos = readdirSync('public/examples', { recursive: true })
    .filter((f) => /\.(?:mp4|webm)$/i.test(f))
    .map((f) => '/examples/' + f.replaceAll('\\', '/'))
    .sort();
  assert(exampleVideos.length >= 21, 'Expected all showcase videos');
  for (const videoPath of exampleVideos) {
    const video = await request(videoPath, 206, {headers:{range:'bytes=0-127'}});
    assert.equal((await video.arrayBuffer()).byteLength, 128);
    assert.equal(video.headers.get('cross-origin-resource-policy'), 'same-origin', videoPath);
    assert.match(video.headers.get('vary') || '', /Sec-Fetch-Site/i, videoPath);
    assert.match(video.headers.get('cache-control') || '', /max-age=604800/, videoPath);
    await request(videoPath, 403, {method:'HEAD', headers:{'sec-fetch-site':'cross-site'}});
  }
  console.log(requests, 'offline HTTP checks passed for private access, delivery and demo media.');
} finally {
  server.close();
  server.closeAllConnections();
}
