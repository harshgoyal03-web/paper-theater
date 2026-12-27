# Paper Theater

[Live catalogue](https://papertheater.studio/en/#catalog) · [Private source repository](https://github.com/harshgoyal03-web/paper-theater)

This is the shared Node 24, Express, EJS and PostgreSQL project for the production website. The live app runs on Heroku as `papertheater-studio`. The root domain is `papertheater.studio` and www redirects there.

## Current handoff

- **27 Dec 2026 · Codex.** Harden Paper Theater and deter copying while preserving playback speed. Changes are local in the shared checkout only. No deployment or push requested.
- **Live.** Last recorded Heroku release v10 serves papertheater.studio. No live data or accounts touched.
- **Changes.** server.js, src/security.js, auth, helpers, db, routes, ZIP handling, views and public JS now protect admin, receipts, replies and uploads. The shared credit appears on five demos only.
- **Verified.** npm test passed 57 loopback checks with mocked Postgres, five demos and 82 redirects. Tested synthetic ZIP and HTML extraction. Browser verified clean editor and replies URLs, sandboxed RSVP form and Pearl Letter playback and catalogue embed.
- **Next.** Before an authorized release, check a representative uploaded site on a separate test database, including media and RSVP updates. Reissue old editor links on release. Public guest URLs and legacy read-only replies still work.

## Working with both editors

Open the same folder in Antigravity and Codex. See [AGENTS.md](AGENTS.md) for the Windows paths. Both tools share the working files, Git index and checked-out branch. Save changes before switching editors. Check `git status -sb` and review any pending diff before starting another edit. Avoid concurrent edits to the same file.

1. Install dependencies with `npm ci` on a new setup. Use Node 24.
2. Run `npm test` for offline checks of JavaScript syntax, EJS templates, catalogue assets and redirects. This does not require a database.
3. For a running local preview, use a separate development PostgreSQL database over TLS. Set the variables in `.env.example` privately, including a trusted CA file in PG_CA_FILE, a local PUBLIC_URL and unique credentials. Start with `node --env-file=.env server.js`. The app creates tables and seeds missing catalogue designs on startup. Never point a development session at production.
4. Check the edited invitations in a browser, including mobile layout, playback, maps and calendar downloads. Test writes only on a development database.
5. Review `git diff`, stage only intended files, review `git diff --cached`, commit and push to `origin`. Use `git push origin main` when working on main. The private GitHub repository holds source history. Local saves are shared immediately, while GitHub receives pushed commits.
6. Publish separately to Heroku only when requested. Check the latest Heroku release and Git history before deploying to avoid replacing another editor's changes. Use the reviewed commit as the build source. Run `npm run check:live` afterward to compare the public catalogue pages with local files and check site health. Differences are expected when local edits have not yet shipped.

## Hosting and recovery

Production uses PT_MODE=production. A separate review environment can use PT_MODE=staging with its own database, PREVIEW_PASSWORD, ADMIN_PASSWORD and SESSION_SECRET. Keep credentials in environment variables.

Postgres stores orders, design settings, leads, RSVPs and uploaded client files. GitHub stores the code and sample invitations only. Keep database backups private and separate. The admin database export includes uploaded invitation files and private management links. Monitor database capacity as uploads grow.

## Private access and invitation media

Use **Copy Private Edit Link** only for trusted editors. Use **Copy Replies Link** for read-only access, including CSV. New links open an eight-hour browser session. Keep the original link to reopen it. Previous editor links need replacing after the security update because the original keys were also used in replies links. An order confirmation stays available for 30 minutes in the ordering browser.

If a private link leaks, choose **Replace Private Links** under **Website, private links & RSVP script**. This invalidates that order’s private sessions and both link types. Share the replacements privately. The public invitation and QR code stay unchanged. Changing SESSION_SECRET invalidates editor links across all orders.

Admin sessions expire after eight hours or a web process restart. Move admin sessions and rate limits to shared storage before adding web processes. Uploads accept HTML documents up to 5 MiB each, within the 50 MiB request and 200 MiB expanded ZIP limits. Uploaded pages run in a sandbox. Test designs that rely on browser storage, module scripts, fonts, or repeat RSVP edits before release. Public demo credits and cross-site media restrictions deter casual copying. Guests can still capture visible content.

## Links for cards and QR codes

Use https://papertheater.studio as the permanent domain. For an old guest link beginning with https://papertheater.up.railway.app replace just the domain, keeping the path, query and fragment. Verify the final guest page before printing a new QR code. Keep client management and reply links private. A printed code pointing directly to the retired Railway hostname cannot be redirected by Heroku.

| Sample | Destination |
| --- | --- |
| Crimson Curtain | https://papertheater.studio/examples/ananya-kabir/full/ |
| Midnight Encore | https://papertheater.studio/examples/vivienne-julian/full/ |
| Jaipur Courtyard | https://papertheater.studio/examples/aarav-meera/full/ |
| Temple of Light | https://papertheater.studio/examples/temple-of-light/full/ |
| Pearl Letter | https://papertheater.studio/examples/pearl-letter/full/ |
