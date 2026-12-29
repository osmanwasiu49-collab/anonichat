# Anonichat (GitHub + Cloudflare)
1. Upload the contents of this folder to a GitHub repository (keep the `public` folder).
2. Cloudflare dashboard > D1: create a database named `anonichat`. In its Console, paste and run `schema.sql`.
3. On GitHub, edit `wrangler.toml`: paste the database ID, and set `MAIL_FROM` to your verified Brevo sender.
4. Cloudflare > Workers & Pages: create a Worker from your GitHub repository. Name it `anonichat`.
   Deploy command: `npx wrangler deploy`. Leave the build command empty.
5. In the Worker's Settings > Variables and Secrets, add a **Secret** named `BREVO_API_KEY`.

After this, every push to the main branch deploys. If `schema.sql` changes, run it again in the D1 Console.
Never commit API keys.

## Updating
Upload all files to GitHub, keep your own `MAIL_FROM` line in `wrangler.toml`, and run `schema.sql` again in the D1 Console (safe to repeat).

## Alerts
Each person taps "Turn on alerts". On iPhone (iOS 16.4 or newer) the app must first be added to the Home Screen.
