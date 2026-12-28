// Run only against the disposable, database-free app from security.test.mjs.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { designs } from '../src/designs.js';

export async function traffic(origin) {
  const paths = ['/en/', ...designs.flatMap(d => [d.example.url, d.example.preview, d.example.opening])];
  const times = [];
  const started = performance.now();
  await Promise.all(Array.from({length: 12}, async (_, worker) => {
    for (let i = 0; i < paths.length; i++) {
      const path = paths[(i + worker) % paths.length];
      const video = path.endsWith('.mp4');
      const before = performance.now();
      const res = await fetch(origin + path, {
        headers: video ? { range: 'bytes=0-65535' } : {},
        redirect: 'error', signal: AbortSignal.timeout(10000)
      });
      assert.equal(res.status, video ? 206 : 200, path);
      const bytes = (await res.arrayBuffer()).byteLength;
      assert(video ? bytes === 65536 : bytes > 0);
      times.push(performance.now() - before);
    }
  }));
  times.sort((a,b) => a-b);
  console.log('Loopback only, mock DB, 12 workers:', times.length, 'responses in',
    Math.round(performance.now()-started), 'ms. p95', Math.ceil(times[Math.ceil(times.length*.95)-1]), 'ms');
}

export async function browserTest(origin) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({channel: process.env.PT_BROWSER || 'chrome', headless: true});
  try {
    for (const mobile of [true, false]) {
      const viewport = mobile ? {width:390,height:844} : {width:1440,height:900};
      const context = await browser.newContext({viewport, isMobile:mobile, hasTouch:mobile});
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ?
        route.continue() : route.abort());
      if (mobile) await context.addInitScript(() => {
        window.latestPaint = 0;
        new PerformanceObserver(list => {
          window.latestPaint = list.getEntries().at(-1).startTime;
        }).observe({type:'largest-contentful-paint', buffered:true});
        Object.defineProperty(navigator, 'connection', {value:{saveData:true,effectiveType:'3g',downlink:1}});
      });
      const page = await context.newPage();
      page.setDefaultTimeout(9000);
      const failures = [], media = [];
      page.on('pageerror', e => failures.push(e.message));
      page.on('request', r => { if (r.resourceType()==='media') media.push(new URL(r.url()).pathname); });
      page.on('response', r => { if (r.status() >= 400) failures.push(r.status()+' '+new URL(r.url()).pathname); });
      async function visit(path) {
        media.length = 0;
        const res = await page.goto(origin + path, {waitUntil:'load'});
        assert.equal(res.status(), 200);
        assert.equal(page.url(), origin + path);
        await page.evaluate(() => document.fonts.ready);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), 'Overflow '+path);
      }
      const playing = selector => page.waitForFunction(s => {
        const video = document.querySelector(s);
        return video && !video.paused && video.currentTime > 0;
      }, selector);
      await visit('/en/');
      assert.equal(await page.locator('.mag-card').count(), designs.length);
      if (mobile) {
        assert.deepEqual(media, [], 'Data saver should wait for a tap');
        await page.locator('[data-play]').click();
      }
      await playing('#hero-film');
      await page.locator('[data-play]').click();
      assert(await page.locator('#hero-film').evaluate(v => v.paused));
      if (mobile) {
        // Lab budget only. No external requests or real production timing claims.
        for (const design of designs) {
          const cover = design.media.cover;
          const bytes = statSync('public' + cover).size;
          assert(bytes <= 200 * 1024, design.slug + ' cover exceeds 200 KiB');
          await visit('/en/designs/' + design.slug + '/');
          await page.waitForFunction(() => window.latestPaint > 0);
          await page.waitForFunction(path => performance.getEntriesByName(location.origin + path)
            .some(entry => entry.responseEnd > 0), cover);
          // Sample after the poster has loaded and the browser has painted it.
          await page.waitForTimeout(500);
          const paint = await page.evaluate(() => window.latestPaint);
          assert(paint <= 2500, design.slug + ' local mobile LCP ' + paint + ' ms exceeds 2500 ms');
          assert.deepEqual(media, [], design.slug + ' data saver should wait for a tap');
          console.log(design.slug, 'mobile loopback LCP sample', Math.ceil(paint), 'ms, cover', bytes, 'bytes');
        }
      } else {
        await visit('/en/designs/ananya-kabir/');
        await playing('.pdp-frame[data-pdp-pane="cover"] video');
      }
      await visit('/en/');
      for (const d of designs) {
        const card = page.locator('.mag-card[data-slug="'+d.slug+'"]');
        await card.locator('.display-case').click();
        await page.locator('#expBackdrop.open').waitFor();
        assert.equal(await page.locator('#expFullLink').getAttribute('href'), d.example.url);
        await page.frameLocator('#expIframe').locator('body').waitFor();
        await page.waitForFunction(path => {
          const frame = document.querySelector('#expIframe').contentWindow;
          return frame.location.pathname + frame.location.search === path && frame.document.readyState === 'complete';
        }, d.example.preview);
        await page.locator('[data-expand-close]').click();
        await page.locator('#expBackdrop.open').waitFor({state:'hidden'});
      }
      for (const d of designs) {
        await visit(d.example.url);
        const jaipur = d.slug === 'aarav-meera';
        if (mobile) {
          // Let the automatic opening timers expire on the two cinematic pages.
          if (['ananya-kabir','vivienne-julian'].includes(d.slug)) await page.waitForTimeout(6500);
          assert.deepEqual(media, [], 'Unexpected preload for '+d.slug);
        }
        const trigger = {'aarav-meera':'#hero video','ananya-kabir':'#intro','temple-of-light':'#open'}[d.slug] || '#cover';
        await page.locator(trigger).click();
        await playing(jaipur ? '#hero video' : '#film');
        assert.deepEqual(failures, [], d.slug+' '+failures.join(', '));
      }
      await context.close();
      console.log(viewport.width, 'px: catalogue,', designs.length, 'previews and full invitation playback OK.');
    }
  } finally { await browser.close(); }
}
