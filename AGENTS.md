# Agent instructions

Work only inside The Factory scope. Preserve the Factory/Nerve boundary: do not query, introspect, alter, or mention `nerve_*` outside the approved boundary guard/manifests. Use `migration/_db.js` for database scripts and batch large updates. Never run Prisma schema push or migrations against Supabase.

Pillars (`ideas`) are fixed ideas, not pipeline items: do not add or use pillar statuses, transitions, kanban columns, or status events. Content (`pieces`) owns the production workflow. All status changes must use `lib/piece-transitions.ts` and retain human gates for `script_validated` and `posted`.

Before handoff run `npx tsc --noEmit`, `npm run build`, and `npm run db:check-boundary`, then report measured database results and blockers.
