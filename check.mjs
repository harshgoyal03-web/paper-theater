// Offline by default. --live performs read-only checks of the public catalogue.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import ejs from 'ejs';
import { designs } from './src/designs.js';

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
  const url = site + '/' + file.replaceAll('\\','/').slice('public/'.length);
  for (const match of source.matchAll(/(?:\b(?:src|poster|href|data-src)=["']|url\(\s*['"]?)([^'"()\s<>?#]+)/gi)) {
    if (!/\.(?:avif|webp|svg|gif|ico|png|jpe?g|css|js|woff2?|ttf|mp4|webm|mp3|m4a|ogg|wav|ics)$/i.test(match[1])) continue;
    const target = new URL(match[1], url);
    if (target.origin === site && target.pathname.startsWith('/examples/')) {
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
if(process.argv.includes('--live')) {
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
    assert(home.includes('data-slug="'+d.slug+'"'),d.slug);
    assert(sitemap.includes(site+'/en/designs/'+d.slug+'/'),d.slug);
    const card = home.split('data-slug="' + d.slug + '"')[1].split('</article>')[0];
    for (const path of [d.example.url, d.example.preview]) {
      assert(card.includes(path.replaceAll('&','&amp;')), 'Incorrect catalogue link for ' + d.slug);
      const html = await page(path);
      const file = new URL(path, site).pathname;
      const local = readFileSync('public' + file + (file.endsWith('/') ? 'index.html' : ''), 'utf8');
      assert(html.replaceAll('\r','')===local.replaceAll('\r',''),'Live page differs from local '+path);
    }
    console.log('Verified full invitation and preview', d.slug);
  }
}
