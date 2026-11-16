// Ideation agents (frame bullets, hook engine, hook filler) run on Anthropic. Idempotent upsert of the bindings.
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    for (const agent of ['core-idea', 'hook-engine', 'hook-filler']) {
      await db.query(
        `INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ($1, 'anthropic_sonnet', 0.6, 2600)
         ON CONFLICT (agent_name) DO UPDATE SET model_id = 'anthropic_sonnet'`, [agent]);
    }
    console.log('bound core-idea, hook-engine, hook-filler to anthropic_sonnet');
  } finally { await db.end(); }
})();
