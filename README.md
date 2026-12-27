# Paper Theater

[Live catalogue](https://papertheater.studio/en/#catalog) · [Private source repository](https://github.com/harshgoyal03-web/paper-theater)

This is the shared Node 24, Express, EJS and PostgreSQL project for the production website. The live app runs on Heroku as `papertheater-studio`. The root domain is `papertheater.studio` and www redirects there.

## Current handoff

- **27 Dec 2026 · Codex · Ready for the next request.** The owner wants one working folder, minimal clutter and easy switches between Antigravity and Codex. Say “Continue Paper Theater” in either editor.
- **Shared project.** Both editor paths use the same checkout and index. GitHub is private. Commit `aa1c97a` saved the compressed media, catalogue, SEO and styling changes. Commit `7c82a90` added checks and shared setup guidance.
- **Live.** Heroku v10 is public at https://papertheater.studio with Postgres for orders, RSVPs, leads, settings and client files. The former preview password was removed. Use the main domain. Old Railway links tested returned 404.
- **Verified.** All five invitation pages matched local HTML. Offline checks covered templates, assets and 82 redirect targets. No printed QR codes were available to inspect.
- **Latest work.** Updated AGENTS.md, GEMINI.md, README.md and package.json to share this note and show Git changes on demand. No website deployment was requested or made.
- **Next.** No pending site edit. Start with the owner's next request. Keep GitHub saves and Heroku releases separate.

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

## Links for cards and QR codes

Use https://papertheater.studio as the permanent domain. For an old guest link beginning with https://papertheater.up.railway.app replace just the domain, keeping the path, query and fragment. Verify the final guest page before printing a new QR code. Keep client management and reply links private. A printed code pointing directly to the retired Railway hostname cannot be redirected by Heroku.

| Sample | Destination |
| --- | --- |
| Crimson Curtain | https://papertheater.studio/examples/ananya-kabir/full/ |
| Midnight Encore | https://papertheater.studio/examples/vivienne-julian/full/ |
| Jaipur Courtyard | https://papertheater.studio/examples/aarav-meera/full/ |
| Temple of Light | https://papertheater.studio/examples/temple-of-light/full/ |
| Pearl Letter | https://papertheater.studio/examples/pearl-letter/full/ |
