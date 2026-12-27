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
