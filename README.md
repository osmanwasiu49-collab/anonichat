# Anonichat
    src/index.js        request entry, checks and routing
    src/routes/         auth, public (no login), owner (login required)
    src/services/       email, push, owner notifications
    src/room.js         live updates (Durable Object)
    tests/smoke.py      two-person browser test
    src/lib.js          validation, database and rate limits
    public/js/core.js   shared helpers
    public/js/views/    one file per screen
    public/styles.css   all styling
    schema.sql          D1 tables (safe to run again)

Deploy: push to GitHub; Cloudflare runs `npx wrangler deploy`. Set `MAIL_FROM` and the database ID in `wrangler.toml`, and `BREVO_API_KEY` as a Secret.
Local: `npm install`, then `npm run dev`.

Test: with `npm run dev` running, `pip install playwright`, `playwright install chromium`, then `python tests/smoke.py`.

Admin: set `ADMIN_EMAIL` in `wrangler.toml` to your confirmed account email, then open the menu > Review reports.
