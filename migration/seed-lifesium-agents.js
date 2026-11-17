// Idempotent: OpenAI provider, two models and bindings for the L.Y.F.E agents. Monthly budget capped at 20 USD.
// Uses ON CONFLICT DO NOTHING for models and bindings, so edits made in Settings > AI providers are never overwritten.
const { connect } = require('./_db');
const providers = [['openai', 'OpenAI', true, 'OPENAI_API_KEY', null, 20]];
const models = [
  ['openai_gpt4o', 'openai', 'gpt-4o', 'GPT-4o', 2.5, 10, 128000, 'strong'],
  ['openai_gpt4o_mini', 'openai', 'gpt-4o-mini', 'GPT-4o mini', 0.15, 0.6, 128000, 'fast'],
];
const bindings = [
  ['lifesium-vision', 'openai_gpt4o_mini', 0.1, 700],
  ['lifesium-director', 'openai_gpt4o_mini', 0.5, 1500],
  ['lifesium-chatter', 'openai_gpt4o_mini', 0.8, 600],
  ['lifesium-newsroom', 'openai_gpt4o_mini', 0.2, 1500],
  ['lifesium-alfred', 'openai_gpt4o_mini', 0.5, 1500],
  ['lifesium-analyst', 'openai_gpt4o_mini', 0.3, 1500],
  ['lifesium-mission-writer', 'openai_gpt4o_mini', 0.8, 500],
];
(async () => {
  const db = await connect();
  try {
    await db.query('BEGIN');
    for (const row of providers) await db.query('INSERT INTO ai_providers (id, display_name, enabled, api_key_env_var, base_url, monthly_budget_usd) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING', row);
    for (const row of models) await db.query('INSERT INTO ai_models (id, provider_id, model_name, display_name, input_price_per_1m, output_price_per_1m, context_window, tier) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING', row);
    for (const row of bindings) await db.query('INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ($1,$2,$3,$4) ON CONFLICT (agent_name) DO NOTHING', row);
    await db.query('COMMIT');
    const counts = await db.query('SELECT (SELECT count(*) FROM ai_providers)::int p, (SELECT count(*) FROM ai_models)::int m, (SELECT count(*) FROM agent_model_bindings)::int b');
    console.log(JSON.stringify(counts.rows[0]));
  } catch (error) { await db.query('ROLLBACK'); throw error; } finally { await db.end?.(); }
})().then(() => process.exit(0)).catch((error) => { console.error(error); process.exit(1); });
