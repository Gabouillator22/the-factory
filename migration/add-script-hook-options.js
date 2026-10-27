// Idempotent: a script no longer bakes a single hook into its body. Up to 3 hook options
// (one per linked hook template) are stored alongside the body, so any of them can be
// read before the same continuity script.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS hook_options jsonb DEFAULT '[]'::jsonb`);
  console.log('scripts.hook_options column ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
