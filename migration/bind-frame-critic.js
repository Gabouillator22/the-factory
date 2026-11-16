// Frame quality critic, bound to Anthropic like the other ideation agents. Idempotent.
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    await db.query(
      `INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ('frame-critic', 'anthropic_sonnet', 0.3, 900)
       ON CONFLICT (agent_name) DO UPDATE SET model_id = 'anthropic_sonnet'`);
    console.log('bound frame-critic to anthropic_sonnet');
  } finally { await db.end(); }
})();
