// Idempotent: Anthropic prompt caching (lib/llm/drivers/anthropic.ts) reports cache_creation and
// cache_read token counts separately from plain input tokens. Persisted per run so cost-per-script
// and caching effectiveness are visible, not just the blended input/output totals.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.agent_runs ADD COLUMN IF NOT EXISTS cache_write_tokens integer`);
  await db.query(`ALTER TABLE public.agent_runs ADD COLUMN IF NOT EXISTS cache_read_tokens integer`);
  console.log('agent_runs cache token columns ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
