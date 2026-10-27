# The Factory operating rules

The Factory is a local internal SaaS. The canonical vocabulary is: `ideas` = pillars, `pillars` = themes, `pieces` = content, `scraped_posts` = competitor posts.

- Never use `prisma db push` or `prisma migrate`; schema changes are idempotent Node scripts in `migration/` using `DIRECT_URL`, followed by manual Prisma schema updates and `npx prisma generate`.
- A pillar is a fixed strategic idea. It has no workflow status; production status belongs only to content in `pieces`.
- New content comes from a pillar, except an explicitly labelled draft without a pillar.
- Human gates remain required for `script_validated` and `posted`.
- Factory must not read or modify any `nerve_*` table, object, or data. Run `npm run db:check-boundary` before and after each lot.
- Keep user-facing text in English and use the canonical English routes.

Useful checks: `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`.
