# Paper Theater on Heroku

This folder is the separate Node 24 + PostgreSQL version. Railway still has its own SQLite project. The source archive for the Heroku Build API comes from git archive HEAD. Never add databases, uploads, credentials or migration snapshots to this repository.

## Runtime

- Use npm ci and npm start. Set DATABASE_URL and a trusted AWS RDS CA file via PG_CA_FILE for development outside Heroku. The server uses the Heroku stack certificate store by default.
- Set PT_MODE to staging for authenticated, read-only review with a unique PREVIEW_PASSWORD and a 24-hour signed browser cookie. Set ADMIN_PASSWORD and SESSION_SECRET separately. Only set PT_MODE to production after preparing the final data sync and domain switch.
- Use a different database for development. Starting the app prepares tables and inserts missing catalogue designs. The five public sample sites remain under public/examples.
- The app stores orders, design state, RSVPs, leads and uploaded invitation files in Postgres. Uploaded media supports HTTP range requests. Large uploads can approach the database limit. Review usage before adding more client sites and move large files to object storage before exhausting capacity.
- The admin database download is a SQLite export with the site_files table. It contains private access links. Keep it encrypted and separate from source control. The Railway version does not automatically unpack site_files.

## Before switching traffic

Verify the current Railway release and uploaded-file inventory. Test the latest Heroku preview. Back up both databases, pause new writes on the old instance briefly or use a shared write target, and reconcile changes since the initial snapshot. Verify row contents, identity sequence positions, media hashes and admin credentials. Do not run the initial empty-database import against a populated database.

Prepare domain verification and HTTPS, set the canonical URL, remove staging access restrictions only at cutover, and check the storefront, customer links and RSVP form. Keep Railway available for rollback. If there are new writes after switching over, reconcile those before routing writes back. Retiring the Railway service would affect previously shared up.railway.app links.

