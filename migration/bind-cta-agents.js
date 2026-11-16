// New ideation agents (CTA type/wording, resource idea proposals), bound to Anthropic. Idempotent.
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    for (const agent of ['cta-agent', 'resource-idea']) {
      await db.query(
        `INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ($1, 'anthropic_sonnet', 0.55, 1400)
         ON CONFLICT (agent_name) DO UPDATE SET model_id = 'anthropic_sonnet'`, [agent]);
    }
    console.log('bound cta-agent, resource-idea to anthropic_sonnet');
  } finally { await db.end(); }
})();
