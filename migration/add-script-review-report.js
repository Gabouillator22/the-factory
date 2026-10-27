// Idempotent: the mandatory second-agent review (lib/writing/review.ts) is persisted per script
// so the compliance check is visible, not just a pass/fail swallowed in `flags`.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS review_report jsonb`);
  console.log('scripts.review_report column ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
