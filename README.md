# Anonichat (GitHub + Cloudflare)
1. Upload the contents of this folder to a GitHub repository (keep the `public` folder).
2. Cloudflare dashboard > D1: create a database named `anonichat`. In its Console, paste and run `schema.sql`.
3. On GitHub, edit `wrangler.toml`: paste the database ID, and set `MAIL_FROM` to your verified Brevo sender.
4. Cloudflare > Workers & Pages: create a Worker from your GitHub repository. Name it `anonichat`.
   Deploy command: `npx wrangler deploy`. Leave the build command empty.
5. In the Worker's Settings > Variables and Secrets, add a **Secret** named `BREVO_API_KEY`.

After this, every push to the main branch deploys. If `schema.sql` changes, run it again in the D1 Console.
Never commit API keys.
