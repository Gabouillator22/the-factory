# Security deployment notes

L.Y.F.E is a single-player app containing sensitive personal data. Do not expose a deployment until the administrator password, session key, database connection, and production checks are configured.

- Browser pages and API routes require the signed `factory_session` cookie, except login/setup, static PWA assets, health, cron (separate bearer secret), and signed third-party webhooks.
- State-changing same-origin API requests require a matching `Origin` header. Webhook handlers must validate their provider signatures themselves.
- Set `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `CRON_SECRET`, and the database URLs in the hosting provider's secret store. Rotate the password and session key if they have ever been shared.
- Keep the GitHub repository private. Never commit `.env*`, database backups, OAuth tokens, or service-role keys.
- Apply only Factory-owned SQL changes through reviewed scripts in `migration/` using `migration/_db.js`. Never run Prisma schema push or Prisma migrations against the shared Supabase project. Never access or alter `nerve_*` tables.
- Verify Factory table RLS and anonymous denial before exposing personal health, finance, or photo data. No RLS migration was run as part of this code build.
- Upload signing and private photo delivery still require a dedicated security pass before enabling photo capture in production.

## Known limits of this build

Login throttling currently lives in process memory and resets on restart; use a shared limiter before scaling beyond one web instance. The deploy gate validates that required settings exist, not that external OAuth, Maps, push, storage, or database services are correctly configured. `npm audit` currently reports vulnerabilities; see `REVIEW.md` before deployment.
