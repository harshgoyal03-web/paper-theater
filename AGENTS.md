# Paper Theater shared workspace

Codex and Antigravity work in **one checkout**. Use `C:\Users\hg870\Projects\paper-theater` for all commands. Both shortcuts resolve to this directory.

- Antigravity — `C:\Users\hg870\.gemini\antigravity\scratch\paper-theater`
- Codex — `C:\Users\hg870\Documents\Codex\paper-theater`

## Switching editors

1. On a new session, a switch, or a request like “Continue Paper Theater”, run `npm run handoff` in the shared checkout. It reads the current handoff in README.md and shows Git status and recent commits. If unavailable, read that section and run `git status -sb` and `git log -4 --oneline` directly.
2. Review relevant working and staged diffs, including untracked files. Reconcile the note with actual files, Git and the latest user request. If work stopped abruptly, use these clues to recover. Only ask for missing details that affect the outcome. A handoff is context, never permission to publish, spend, delete or contact anyone.
3. Continue the unfinished task within the user's instructions. If nothing is pending, give a brief status and wait for the next request. Avoid simultaneous edits or branch switches while another editor is working. Preserve unrelated and in-progress changes.
4. **Keep one short handoff.** Replace just the “Current handoff” section of README.md in place after meaningful changes or decisions, before pausing or switching, and at safe checkpoints during long tasks. If the user only asks a question or requests read-only work, leave files alone. Re-read the section before writing to avoid overwriting newer work.
5. Record the date and editor, goal and decisions, changed files or commit, checks and failures, what is live vs local, blockers, and the next concrete step. Keep it under 12 lines. Let Git record older versions. Never include chat transcripts, credentials, private links, guest details or customer data.

## Keep the project small

- Work in place. Do not create duplicate projects, dated backup folders, per-editor logs or fresh copies of existing invitations. Use Git for version history. Keep independent database backups private.
- Keep the live samples in `public/examples/`. Reuse shared assets. Never commit .env files, secrets, uploaded client sites, database exports or throwaway test artifacts.

## Keep the Owner's Manual in sync

- The shared owner's manual lives in `docs/owners-manual.html` and `docs/Paper-Theater-Complete-Owners-Manual.pdf` (never served publicly by Express; must never contain passwords, secrets, or private links).
- Whenever site routes, services, limits, security, tests, commands, or workflows change, update `docs/owners-manual.html`, re-render `docs/Paper-Theater-Complete-Owners-Manual.pdf` (headless Edge/Chrome), and note the manual update in `README.md` (`## Current handoff`) so both editors stay in sync.

- Check both PDFs whenever the site or its settings change, including contact details, social handles, prices and customer instructions. If any information no longer matches, revise the affected pages before handoff. The interactive owner guide is at `C:/Users/hg870/Documents/Codex/output/pdf/Paper-Theater-Owners-Guide.pdf`. Preserve its links and checklist, check the rendered pages and record the files and pages updated in the same README handoff. Keep both manuals private.

## Saving and releasing

- Private GitHub `origin` is https://github.com/harshgoyal03-web/paper-theater on `main`. Review the staged diff and run `npm test` before committing. Push reviewed changes when requested. Do not silently include another editor's work.
- Only publish when explicitly requested. Check the current Heroku release first. A GitHub push is separate from deployment. Run `npm run check:live` after a release and inspect changed flows in a browser.
- Heroku app `papertheater-studio` uses Node 24, Express, EJS and PostgreSQL. Use https://papertheater.studio for links and QR codes. Railway is retired. See README.md for operations and the current handoff.
- Heroku host https://papertheater-studio-a58b8a36f621.herokuapp.com serves the published app. The production database uses DATABASE_URL for design_state, orders, rsvps, leads and site_files. Use a separate development database when testing writes.
