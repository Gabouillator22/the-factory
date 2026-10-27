// Idempotent: register extra OpenAI models in ai_models, but only the ones that actually answer on this key.
// Prices are unknown to the app: input_price_per_1m / output_price_per_1m stay 0 until set (cost tracking reads them).
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env.local'), quiet: true });
const OpenAI = require('openai').default || require('openai');
const { connect } = require('./_db');
const candidates = [['openai_gpt54', 'gpt-5.4', 'GPT-5.4', 'strong'], ['openai_gpt54_mini', 'gpt-5.4-mini', 'GPT-5.4 mini', 'fast'], ['openai_gpt55', 'gpt-5.5', 'GPT-5.5', 'strong'], ['openai_gpt61sol', 'gpt-6.1-sol', 'GPT-6.1 Sol', 'strong'], ['openai_gpt61terra', 'gpt-6.1-terra', 'GPT-6.1 Terra', 'balanced'], ['openai_gpt6sol', 'gpt-6-sol', 'GPT-6 Sol', 'strong'], ['openai_gpt41', 'gpt-4.1', 'GPT-4.1', 'balanced']];
(async () => {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY }); const db = await connect(); const ok = []; const failed = [];
  try {
    for (const [id, model, label, tier] of candidates) {
      try {
        const body = { model, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] };
        if (/^gpt-(3|4)/.test(model)) body.max_tokens = 5; else body.max_completion_tokens = 200;
        const r = await client.chat.completions.create(body);
        if (!r.choices?.[0]) throw new Error('empty response');
        await db.query(`INSERT INTO ai_models (id, provider_id, model_name, display_name, input_price_per_1m, output_price_per_1m, context_window, tier, active) VALUES ($1,'openai',$2,$3,0,0,128000,$4,true) ON CONFLICT (id) DO UPDATE SET model_name=$2, display_name=$3, active=true`, [id, model, label, tier]);
        ok.push(model);
      } catch (error) { failed.push(`${model}: ${String(error.message).slice(0, 80)}`); }
    }
    console.log(`Registered: ${ok.join(', ') || 'none'}`); if (failed.length) console.log(`Not available: ${failed.join(' | ')}`);
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
