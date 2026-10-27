// Idempotent: register and bind the piece-brief-filler agent (fills angle/who/pain/why from the pillar).
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`INSERT INTO agents (id, name, role, default_model, allowed_tools, status) VALUES ('agent_piece_brief_filler', 'piece-brief-filler', 'enrichment', 'gpt_4o', ARRAY[]::text[], 'active') ON CONFLICT (name) DO NOTHING`);
  await db.query(`INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ('piece-brief-filler', 'openai_gpt54', 0.6, 1500) ON CONFLICT (agent_name) DO UPDATE SET model_id='openai_gpt54', temperature=0.6, max_tokens=1500`);
  console.log('piece-brief-filler bound to GPT-5.4');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
