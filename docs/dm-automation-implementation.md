# Instagram DM automation implementation

Status: in progress. This checklist records verified work and the remaining live-access gates for LOT 12.

## Baseline and decisions

- [x] Read `CLAUDE.md`, `AGENTS.md`, `DECISIONS.md`, database boundary guard and registration file.
- [x] Confirmed the working tree contains unrelated user work; preserve it.
- [x] Baseline `npm run db:check-boundary`, `npx tsc --noEmit -p tsconfig.json`, and `npm run test:writing` pass.
- [x] Actual auth differs from the brief: `app/api/auth/[...nextauth]` is empty, `next-auth` is not installed, and `/login` redirects home. Implement a small signed session with environment credentials instead of an imaginary NextAuth integration.
- [x] The Anthropic key is now configured locally (ignored `.env.local`) from Gabrielle's prior request; never display or commit it. The DM agent still degrades to its configured OpenAI binding when Anthropic is unavailable.
- [ ] Credentials required before local login/tunnel use: `FACTORY_AUTH_USER`, `FACTORY_AUTH_PASSWORD`, `FACTORY_AUTH_SECRET`.

## Build order

1. [x] Security session/middleware, additive schema migration, IG message/comment scopes, signed webhook receipt/dedupe, token-refresh endpoint.
   - Added 21 registered Factory tables through `migration/add-dm-automation.js`; migration executed successfully (idempotent CREATE TABLE/INDEX only).
   - `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit -p tsconfig.json`, `npm run db:check-boundary`, and `npm run test:writing` pass.
   - Started the dev server on port 3001 with `.next-v17`; the previous process was confirmed to run from this repo before it was stopped.
   - Meta OAuth scopes now include business messages and comments. HMAC signature verification and subscription verification are required; there is no bypass.
   - Remaining setup: set `FACTORY_AUTH_USER`, `FACTORY_AUTH_PASSWORD`, `FACTORY_AUTH_SECRET` (32+ chars), `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, and `META_IG_REDIRECT_URI` in `.env.local`; configure Meta webhook URL/fields and approved permissions.
2. [ ] Event router, resumable flow engine, dedupe, compliance, simulator fixtures and signature tests.
3. [ ] Automation CRUD, visual builder, templates, prompt-to-flow, simulator, Activate DM.
4. [ ] Inbox, human takeover, contacts and CSV export.
5. [ ] AI Manager and knowledge base.
6. [ ] Contests, points, referrals and public leaderboard.
7. [ ] Broadcast eligibility, payments, email, lead webhooks and opt-out.
8. [ ] Telegram, TikTok, WhatsApp adapters/webhooks and honest simulator/access states.
9. [ ] Quizzes, courses, follow-ups, trust scoring and affiliates.
10. [ ] ManyChat/screenshot import and Virale hub.
11. [ ] Dashboard analytics and Automation theme/responsive/accessibility pass.

## Verification evidence

- Live Meta delivery is not tested without the app's requested scopes, webhook registration, Instagram message access, and a second account. Simulator must never represent an external send as successful.
- No external DM, email, payment, broadcast, or publication is sent during implementation tests.
