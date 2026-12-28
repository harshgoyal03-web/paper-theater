// Offline by default. --live performs read-only checks of the public catalogue.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import ejs from 'ejs';
import { designs, samplePages } from './src/designs.js';

const site = 'https://papertheater.studio';
const live = designs.filter(d => d.example);
function inspect(dir, ext, fn) {
  for (const file of readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (file.isFile() && file.name.endsWith(ext)) fn(join(file.parentPath,file.name));
  }
}
function syntax(file) {
  execFileSync(process.execPath, ['--check',file], {stdio:'inherit'});
}
syntax('server.js');
inspect('src','.js',syntax);
inspect('public/js','.js',syntax);
inspect('public/examples','.js',syntax);
inspect('views','.ejs',file => ejs.compile(readFileSync(file,'utf8'),{filename:file}));
assert.equal(new Set(designs.map(d=>d.slug)).size,designs.length,'Duplicate catalogue slug');
assert(live.length>0,'No catalogue examples');
function asset(url) {
  const target = new URL(url,site);
  assert(target.origin === site && target.pathname.startsWith('/examples/'),url);
  const file = 'public'+target.pathname+(target.pathname.endsWith('/')?'index.html':'');
  const stat = statSync(file);
  assert(stat.isFile() && stat.size>0,file);
}
for (const d of live) {
  for (const url of [d.media.cover, d.example.url, d.example.preview, d.example.opening, d.example.webm].filter(Boolean)) asset(url);
}
// Check direct references so stale paths cannot be masked by redirects.
let references = 0;
for (const ext of ['.css', '.html']) inspect('public/examples', ext, file => {
  const source = readFileSync(file, 'utf8');
  assert(!/onthelist\.run|zareqia/i.test(source), 'Third-party agency credit in ' + file);
  const url = site + '/' + file.replaceAll('\\','/').slice('public/'.length);
  for (const match of source.matchAll(/(?:\b(?:src|poster|href|data-src)=["']|url\(\s*['"]?)([^'"()\s<>?#]+)/gi)) {
    if (!/\.(?:avif|webp|svg|gif|ico|png|jpe?g|css|js|woff2?|ttf|mp4|webm|mp3|m4a|ogg|wav|ics)$/i.test(match[1])) continue;
    const target = new URL(match[1], url);
    if (target.origin === site && target.pathname.startsWith('/fonts/')) {
      assert(statSync('public' + target.pathname).size > 0, target.pathname);
      references++;
    } else if (target.origin === site && target.pathname.startsWith('/examples/')) {
      asset(target.href);
      references++;
    }
  }
});
console.log('Checked', references, 'direct sample references.');
assert.equal(live.length, designs.length);
for (const d of live) {
  for (const ext of ['mp4','webm']) asset('/examples/' + d.slug + '/preview.' + ext);
}
console.log('Syntax, templates, previews and catalogue assets OK for',live.length,'invitations.');

// Cloudflare adds one script before </body>. Only its request ID (twice) and
// timestamp vary. Review any new script before updating this fingerprint.
const cloudflareHash = '1170f5d2604a6983f4d781be539c6a7354a00771232a4f03bc73cdc7ef36137f';
function scriptFingerprint(script) {
  const params = /window\.__CF\$cv\$params=\{r:'([a-f0-9]{16})',t:'[A-Za-z0-9+/]{14}=='\}/;
  const match = script.match(params);
  if (!match) return null;
  const src = '/cdn-cgi/challenge-platform/scripts/jsd/main.js';
  const normalized = script.replace(params, 'window.__CF$cv$params={}')
    .replace(src + '?ray=' + match[1] + "'", src + "'");
  return createHash('sha256').update(normalized).digest('hex');
}

function comparePage(local, html, expectedHash = cloudflareHash) {
  local = local.replaceAll('\r\n', '\n');
  html = html.replaceAll('\r\n', '\n');
  if (html === local) return 'exact';
  const end = local.lastIndexOf('</body>');
  if (end < 0 || html.length <= local.length ||
      !html.startsWith(local.slice(0, end)) || !html.endsWith(local.slice(end))) return 'different';
  const insertion = html.slice(end, end + html.length - local.length);
  return scriptFingerprint(insertion) === expectedHash ? 'cloudflare' : 'different';
}

// Exercise the comparison offline with a synthetic marker, never a saved live response.
{
  const local = '<body>Invite\n</body>';
  const marker = "<script>window.__CF$cv$params={r:'0123456789abcdef',t:'AAAAAAAAAAAAAA=='};" +
    "var url='/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=0123456789abcdef'</script>";
  const hash = scriptFingerprint(marker);
  assert(hash);
  const page = local.replace('</body>', marker + '</body>');
  assert.equal(comparePage(local, local.replace('\n', '\r\n')), 'exact');
  assert.equal(comparePage(local, page.replaceAll('0123456789abcdef', 'fedcba9876543210')
    .replace('AAAAAAAAAAAAAA==', 'BBBBBBBBBBBBBB=='), hash), 'cloudflare');
  assert.equal(comparePage(local, page), 'different');
  for (const changed of [page.replace('Invite', 'Other'), page.replace('var url', 'var other'),
    page.replace('Invite', ''), page.replace('</body>', marker + '</body>'),
    page.replace('</body>', '<script>extra()</script></body>'), marker + local, '<body>Waiting</body>']) {
    assert.equal(comparePage(local, changed, hash), 'different');
  }
}

if(process.argv.includes('--live')) {
  // Check videos even when a page check fails. Keep both failures visible.
  async function checkPages() {
    let cloudflarePages = 0;
    async function page(path) {
      const response = await fetch(site+path,{signal:AbortSignal.timeout(20000),redirect:'error'});
      assert.equal(response.status,200,path);
      return response.text();
    }
    assert.equal(JSON.parse(await page('/health')).db,true);
    const home = await page('/en/');
    const sitemap = await page('/sitemap.xml');
    assert.equal((home.match(/class="mag-card"/g)||[]).length,live.length);
    assert(!sitemap.includes('/collections/birthday/') && !home.includes('data-f='));
    for (const d of live) {
      const checkout = await page('/en/order/' + d.slug + '/?package=invitation');
      assert(checkout.includes('id="orderForm"') && checkout.includes('name="package" value="invitation" checked'),
        'Checkout failed for ' + d.slug);
      assert(home.includes('data-slug="'+d.slug+'"'),d.slug);
      assert(sitemap.includes(site+'/en/designs/'+d.slug+'/'),d.slug);
      const card = home.split('data-slug="' + d.slug + '"')[1].split('</article>')[0];
      for (const path of [d.example.url, d.example.preview]) {
        assert(card.includes(path.replaceAll('&','&amp;')), 'Incorrect catalogue link for ' + d.slug);
        const html = await page(path);
        const file = new URL(path, site).pathname;
        const local = samplePages.get(file.replace(/\/$/, '/index.html')).html;
        const result = comparePage(local, html);
        assert(result !== 'different', 'Unexpected live HTML change at ' + path + '. Compare the page and any Cloudflare script with the reviewed version.');
        if (result === 'cloudflare') cloudflarePages++;
      }
      const bare = new URL(d.example.url, site).pathname;
      const link = await fetch(site + bare, {method:'GET', signal:AbortSignal.timeout(20000), redirect:'manual'});
      await link.body?.cancel();
      assert(link.status === 302 && new URL(link.headers.get('location'), site).href === site + d.example.url,
        'Stale unversioned sample at ' + bare + '. Check its CDN cache.');
      console.log('Verified invitation, preview and current redirect', d.slug);
    }
    console.log('Verified', live.length * 2, 'pages, including', cloudflarePages, 'with the known Cloudflare script.');
  }
  const pageError = await checkPages().catch(error => error);
  if (pageError) console.error(pageError);
  const liveVideos = readdirSync('public/examples', { recursive: true })
    .filter((f) => /\.(?:mp4|webm)$/i.test(f))
    .map((f) => '/examples/' + f.replaceAll('\\', '/'))
    .sort();
  const failures = [];
  for (const videoPath of liveVideos) {
    let cache = 'unknown';
    try {
      const res = await fetch(site + videoPath, {
        headers: { range: 'bytes=0-127', 'sec-fetch-site': 'same-origin', referer: site + '/en/' },
        signal: AbortSignal.timeout(20000),
        redirect: 'error',
      });
      cache = res.headers.get('cf-cache-status') || cache;
      if (res.status !== 206) {
        await res.body?.cancel();
        throw Error('expected 206, received ' + res.status);
      }
      const issues = [];
      const expected = readFileSync('public' + videoPath);
      const chunk = Buffer.from(await res.arrayBuffer());
      if (chunk.byteLength !== 128) issues.push('incorrect range length');
      else if (!chunk.equals(expected.subarray(0, 128))) issues.push('stale cached bytes');
      if (res.headers.get('content-range') !== `bytes 0-127/${expected.byteLength}`) issues.push('stale content-range size');
      if (res.headers.get('cross-origin-resource-policy') !== 'same-origin') issues.push('missing same-origin CORP');
      if (issues.length) throw Error(issues.join(', '));
    } catch (err) {
      failures.push(`${videoPath} [${cache}] ${err.message}`);
    }
  }
  if (failures.length) {
    console.error(failures.join('\n'));
    throw Error(`${failures.length} of ${liveVideos.length} video checks failed`);
  }
  console.log('Verified', liveVideos.length, 'videos with 206 CORP.');
  if (pageError) process.exitCode = 1;
}
