// Idempotent: production KPI tracking — a production (shoot) date distinct from the existing
// release date, and a new production_goals table (recurring weekly target per platform+format,
// with optional per-week overrides via a nullable weekly_plan_id).
//
// No unique index on weekly_plans.start_date: legacy Airtable-imported data already has one
// duplicate pair for the same calendar week (wk_reccjoV0xa5rBaO1H / wk_recrlwmiw9i6IFsJg, both
// 2026-08-17), and only one of them has pieces linked. Cleaning that up is a one-row manual delete
// outside this migration's scope — lib/production-weeks.ts's getOrCreateWeek() is written to be
// safe without the constraint (it prefers an existing row with linked pieces when duplicates exist).
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS production_date timestamptz`);
  console.log('pieces.production_date column ready');

  await db.query(`
    CREATE TABLE IF NOT EXISTS public.production_goals (
      id             text PRIMARY KEY,
      weekly_plan_id text REFERENCES public.weekly_plans(id),
      platform       "Platform" NOT NULL,
      format         "PieceFormat" NOT NULL,
      weekly_target  integer NOT NULL,
      created_at     timestamptz NOT NULL DEFAULT now(),
      updated_at     timestamptz NOT NULL DEFAULT now()
    )
  `);
  console.log('production_goals table ready');

  await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS production_goals_template_uq ON public.production_goals (platform, format) WHERE weekly_plan_id IS NULL`);
  await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS production_goals_week_uq ON public.production_goals (weekly_plan_id, platform, format) WHERE weekly_plan_id IS NOT NULL`);
  console.log('production_goals unique indexes ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
