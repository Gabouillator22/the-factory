# Security review — 2026-11-17

- Auth tests passed for signed session validation, expiry, tampering and same-origin checks.
- Smoke checks passed: `/api/health` 200, `/login` 200, unauthenticated `/api/lifesium/map` 401.
- `db:check-boundary` passed: zero forbidden references and zero cross-boundary foreign keys.
- Read-only DB doctor passed: no migrations or writes were run.
- `npm audit` reports four unresolved advisories in the current dependency tree: 2 moderate, 1 high, 1 critical. The critical advisory requires a Next.js major-version upgrade; no forced major upgrade was applied.
- Login throttle is in process memory. Upload signing/private delivery is not complete. No secrets-history scanner or anonymous RLS integration check was run.
- Conclusion: do not expose production health, finance, or photo data until the dependency and upload/RLS items are addressed.
