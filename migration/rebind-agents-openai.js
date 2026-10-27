// Idempotent: everything runs on the OpenAI key. Writing/creative agents -> gpt-4o, scoring/analysis -> gpt-4o-mini.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`UPDATE agent_model_bindings SET model_id='openai_gpt4o' WHERE model_id='anthropic_sonnet' OR agent_name IN ('hook-engine','hook-rewriter','rewrite-hook')`);
  await db.query(`UPDATE agent_model_bindings SET model_id='openai_gpt4o_mini' WHERE model_id='anthropic_haiku' AND agent_name<>'hook-engine'`);
  const { rows } = await db.query(`SELECT agent_name, model_id FROM agent_model_bindings WHERE model_id LIKE 'anthropic%'`);
  console.log(rows.length ? `Still on Anthropic: ${JSON.stringify(rows)}` : 'All bindings are on OpenAI');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
