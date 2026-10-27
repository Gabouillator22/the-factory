// Idempotent: a pillar carries an AI enrichment layer (deep thesis, angles, pain points, novelty, hook territory).
// The enrichment is a jsonb document; the waterfall and the writer read from it to produce specific, varied content.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.pillars ADD COLUMN IF NOT EXISTS enrichment jsonb`);
  await db.query(`ALTER TABLE public.pillars ADD COLUMN IF NOT EXISTS enriched_at timestamptz`);
  await db.query(`INSERT INTO agents (id, name, role, default_model, allowed_tools, status) VALUES ('agent_pillar_enricher', 'pillar-enricher', 'enrichment', 'gpt_4o', ARRAY[]::text[], 'active') ON CONFLICT (name) DO NOTHING`);
  await db.query(`INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ('pillar-enricher', 'openai_gpt54', 0.7, 4000) ON CONFLICT (agent_name) DO UPDATE SET model_id='openai_gpt54', temperature=0.7, max_tokens=4000`);
  const { rows: [r] } = await db.query(`SELECT COUNT(*) FILTER (WHERE enrichment IS NOT NULL) enriched, COUNT(*) total FROM pillars WHERE deleted_at IS NULL`);
  console.log(`pillars enrichment column ready: ${r.enriched}/${r.total} enriched`);
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
