# Paper Theater — Shared Workspace Guide (Antigravity & Codex)

This is the **single canonical repository** for **Paper Theater**.

## Shared Workspace Paths (All Point to the Exact Same Files)
- Canonical folder: `C:\Users\hg870\Projects\paper-theater`
- Antigravity link: `C:\Users\hg870\.gemini\antigravity\scratch\paper-theater`
- Codex link: `C:\Users\hg870\Documents\Codex\paper-theater`

Any edit made from either Antigravity or Codex immediately updates the same live files on disk. **Do not create duplicate copies or dated backup clones of this project.**

## Production Hosting (Heroku)
- **Heroku App:** `papertheater-studio`
- **Heroku URL:** `https://papertheater-studio-a58b8a36f621.herokuapp.com`
- **Custom Domain:** `https://papertheater.studio` (`www.papertheater.studio`)
- **Runtime:** Node 24 (`npm start`, `npm run dev`), Express, EJS, PostgreSQL (`pg`)
- **Database:** Heroku Postgres (`DATABASE_URL`, tables: `design_state`, `orders`, `rsvps`, `leads`, `site_files`)

## Rules for Both AI Agents
1. Never commit `.env`, database dumps, credentials, or temporary test artifacts to this repository.
2. Keep `public/examples/` intact — these are the live catalogue demo sites.
3. Railway is deprecated for this project; all deployments target Heroku (`papertheater-studio`).

## Git and publishing

- Both editors use the same working tree and Git index. Review `git status -sb` before editing. Do not discard or silently include another editor's pending changes.
- The private GitHub remote is `origin` at https://github.com/harshgoyal03-web/paper-theater. The shared branch is `main`. Run `npm test`, review the staged diff and push reviewed work to GitHub when requested.
- A GitHub push saves a version. Deploy to Heroku only on an explicit publishing request. Verify the latest release first, then check the deployed site with `npm run check:live` and inspect any changed flows in a browser.
- Use https://papertheater.studio for new guest links and QR codes. See README.md for the verified sample destinations and recovery guidance.
