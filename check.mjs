// Offline by default. --live performs read-only checks of the public catalogue.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import ejs from 'ejs';
import { designs } from './src/designs.js';
import redirects from './src/example-redirects.json' with {type: 'json'};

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
for (const [from,to] of Object.entries(redirects)) {
  assert(!Object.hasOwn(redirects,to),'Chained redirect from '+from);
  asset('/examples/'+to);
}
console.log('Syntax and templates OK. Checked',live.length,'invitations and',Object.keys(redirects).length,'redirect targets.');
if(process.argv.includes('--live')) {
  async function page(path) {
    const response = await fetch(site+path,{signal:AbortSignal.timeout(20000),redirect:'error'});
    assert.equal(response.status,200,path);
    return response.text();
  }
  assert.equal(JSON.parse(await page('/health')).db,true);
  const home = await page('/en/');
  const sitemap = await page('/sitemap.xml');
  for (const d of live) {
    assert(home.includes('data-slug="'+d.slug+'"'),d.slug);
    assert(sitemap.includes(site+'/en/designs/'+d.slug+'/'),d.slug);
    const path = d.example.url;
    const html = await page(path);
    const local = readFileSync('public'+new URL(path,site).pathname+'index.html','utf8');
    assert(html.replaceAll('\r','')===local.replaceAll('\r',''),'Live page differs from local '+path);
    console.log('Verified',site+path);
  }
}
