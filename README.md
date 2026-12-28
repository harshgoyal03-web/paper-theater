# Paper Theater

[Live catalogue](https://papertheater.studio/en/#catalog) · [Private source repository](https://github.com/harshgoyal03-web/paper-theater)

This is the shared Node 24, Express, EJS and PostgreSQL project for the production website. The live app runs on Heroku as `papertheater-studio`. The root domain is `papertheater.studio` and www redirects there.

## Current handoff

- **28 Dec 2026 · Codex · Phase 1 release in progress.** Heroku v17 and origin/main remain at Antigravity's ce39c23. No production data, DNS or Cloudflare changes.
- **Delivery.** src/designs.js and server.js version sample HTML and linked JS/CSS, route old bookmarks to current pages and avoid cached health results. check.mjs recognizes the reviewed Cloudflare insertion and checks bare sample links after deployment.
- **Mobile and storage.** The catalogue and all five designs defer video on data saver or slow connections. Removed five unused or duplicate files (988,127 bytes) and compacted Git without dropping history. Digital-only catalogue.
- **Tests passed.** npm test checked 172 references, 82 HTTP requests and a synthetic admin backup restore. npm run test:browser passed in Chrome at 390 and 1440 px. npm run test:traffic passed 192 local requests with a mock database. No production load or Postgres restore test.
- **Monitoring.** The availability workflow passed one manual live check. Hourly runs await GitHub push and Actions activation.
- **Next.** Publish Phase 1 and @_papertheater to GitHub and Heroku, including the INSTAGRAM setting. After release, purge stale unversioned demo HTML in Cloudflare and run npm run check:live. The old Crimson, Midnight and Jaipur links previously served stale HTML. Review any new Cloudflare script before changing its fingerprint.
- **28 Dec 2026 · Codex.** Reviewed Antigravity’s owner manual and made a nine-page interactive guide at `C:/Users/hg870/Documents/Codex/output/pdf/Paper-Theater-Owners-Guide.pdf`. Original preserved. Checked all pages, internal navigation and eight checkboxes. No app edits or deployment.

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

- `npm run test:browser` runs mobile data saver and desktop checks in installed Chrome. Set PT_BROWSER to msedge to use Edge. The test blocks external requests.
- `npm run test:traffic` runs a bounded read-only simulation against localhost with a mock database. It does not measure Heroku capacity.
- `npm test` includes a synthetic admin export and restore across all five tables. Test real Postgres recovery separately in an isolated database.
- After the availability workflow reaches the default GitHub branch, check Actions and failure notification settings. It checks the database and catalogue hourly with retries. Run `npm run check:live` after deployment to verify the published versions and old link redirects.
