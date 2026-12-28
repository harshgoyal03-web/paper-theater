# Paper Theater

[Live catalogue](https://papertheater.studio/en/#catalog) · [Private source repository](https://github.com/harshgoyal03-web/paper-theater)

This is the shared Node 24, Express, EJS and PostgreSQL project for the production website. The live app runs on Heroku as `papertheater-studio`. The root domain is `papertheater.studio` and www redirects there.

## Current handoff

- **28 Dec 2026 · Antigravity & Codex · Phase 1.5 published (`Heroku v20`).** Shipped app + hourly availability workflow to GitHub `origin/main` and Heroku `papertheater-studio`. No automatic deletion or production order mutations.
- **Branding & hard video watermarks.** Removed the `On The List` (`onthelist.run`) credit from `public/examples/vivienne-julian/full/index.html` (founder confirmed commercial rights) and added a regression guard in `check.mjs`. Burned `Paper Theater` / `papertheater.studio` watermarks into all 21 showcase videos (`48.03 → 45.43 MB`), regenerated `film-ruby2.json` and `cover-v5.json` WebCodecs indices, and stored unwatermarked masters privately in gitignored `backups/video-masters/`.
- **Design page LCP & Coming Soon cleanup.** Preloaded PDP hero cover (`fetchpriority="high"`), removed above-the-fold `.reveal`/`data-split` opacity delay on `views/design.ejs`, deferred PDP/order video load, lazy-loaded below-the-fold card posters (`-43%` Slow-4G LCP), and removed the `/admin` `Set All Coming Soon` footgun and dead `soon` checkout paths.
- **Retention & monitor.** Shipped advisory-only 500-row batched retention report (`src/retention.js`, `test/retention.mjs`) with separate `openUntil`, `retainUntil`, and `lastContact` controls (`COALESCE` JSONB merge in `src/routes/admin.js` & `src/routes/api.js`), plus `/health?catalogue=1` for the Cloudflare-resilient hourly GitHub Actions monitor (`.github/workflows/availability.yml`).
- **Verification & manuals.** Passed `npm test` (130 HTTP checks, 172 asset refs, 15 retention lifecycles, 501-order scan, synthetic restore), `npm run test:traffic` (192 reqs), `npm run test:browser` (390/1440 px, 5 mobile LCP budgets), and `npm run check:live` (byte-verified 21 watermarked videos + `206` `same-origin` CORP after Cloudflare refresh). Kept private manuals ignored via `/docs/` in `.gitignore` and synced both PDFs for v20.
- **Next.** Watch the next scheduled `:17` hourly GitHub Actions run (`Paper Theater availability`) and review optional Cloudflare Zero Trust Access MFA for `/admin` when ready.

## Working with both editors

Open the same folder in Antigravity and Codex. See [AGENTS.md](AGENTS.md) for the Windows paths. Both tools share the working files, Git index and checked-out branch. Save changes before switching editors. Check `git status -sb` and review any pending diff before starting another edit. Avoid concurrent edits to the same file.

1. Install dependencies with `npm ci` on a new setup. Use Node 24.
2. Run `npm test` for offline checks of JavaScript syntax, EJS templates, catalogue assets and HTTP access controls. This does not require a database.
3. For a running local preview, use a separate development PostgreSQL database over TLS. Set the variables in `.env.example` privately, including a trusted CA file in PG_CA_FILE, a local PUBLIC_URL and unique credentials. Start with `node --env-file=.env server.js`. The app creates tables and seeds missing catalogue designs on startup. Never point a development session at production.
4. Check the edited invitations in a browser, including mobile layout, playback, maps and calendar downloads. Test writes only on a development database.
5. Review `git diff`, stage only intended files, review `git diff --cached`, commit and push to `origin`. Use `git push origin main` when working on main. The private GitHub repository holds source history. Local saves are shared immediately, while GitHub receives pushed commits.
6. Publish separately to Heroku only when requested. Check the latest Heroku release and Git history before deploying to avoid replacing another editor's changes. Use the reviewed commit as the build source. Run `npm run check:live` afterward to compare the public catalogue pages with local files and check site health. Differences are expected when local edits have not yet shipped.

## Hosting and recovery

Production uses PT_MODE=production. A separate review environment can use PT_MODE=staging with its own database, PREVIEW_PASSWORD, ADMIN_PASSWORD and SESSION_SECRET. Keep credentials in environment variables.

Postgres stores orders, design settings, leads, RSVPs and uploaded client files. GitHub stores the code and sample invitations only. Keep database backups private and separate. The admin database export includes uploaded invitation files and private management links. Monitor database capacity as uploads grow.

## Private access and invitation media

Use **Copy Private Edit Link** only for trusted editors. Use **Copy Replies Link** for read-only access, including CSV. New links open an eight-hour browser session. Keep the original link to reopen it. Legacy query links are retired. An order confirmation stays available for 30 minutes in the ordering browser.

If a private link leaks, choose **Replace Private Links** under **Website, private links & RSVP script**. This invalidates that order’s private sessions and both link types. Share the replacements privately. The public invitation URL stays unchanged. Changing SESSION_SECRET invalidates editor links across all orders.

Admin sessions expire after eight hours or a web process restart. Move admin sessions and rate limits to shared storage before adding web processes. Uploads accept HTML documents up to 5 MiB each, within the 50 MiB request and 200 MiB expanded ZIP limits. Uploaded pages run in a sandbox. Test designs that rely on browser storage, module scripts, fonts, or repeat RSVP edits before release. Public demo credits and cross-site media restrictions deter casual copying. Guests can still capture visible content.

## Online catalogue and checks

Share [the catalogue](https://papertheater.studio/en/#catalog) or copy the current full invitation link from a design. Restart the local app after changing sample HTML, scripts or styles so it regenerates the versioned links. Give changed video and image files new names when replacing them.

- `npm run test:browser` runs mobile data saver and desktop checks in installed Chrome. Set PT_BROWSER to msedge to use Edge. The test blocks external requests and checks every mobile design locally against a 200 KiB cover and 2.5 s LCP budget.
- `npm run test:traffic` runs a bounded read-only simulation against localhost with a mock database. It does not measure Heroku capacity.
- `npm test` includes a synthetic admin export and restore across all five tables. Test real Postgres recovery separately in an isolated database.
- After the availability workflow reaches the default GitHub branch, check Actions and failure notification settings. The revised hourly job requires the matching Heroku release. It checks the database and catalogue through /health?catalogue=1 and tests the public shop separately. If Cloudflare challenges the runner, verify the public page in a browser. Run `npm run check:live` after deployment to verify the published versions and old link redirects.
