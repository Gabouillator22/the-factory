// Idempotent: register GPT-5.4 and GPT-6.1 Sol on the existing OpenAI key and bind writing agents to GPT-5.4.
// Prices are NOT known to the app: fill input_price_per_1m / output_price_per_1m from the OpenAI pricing page (cost tracking reads them).
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  for (const [id, name, label] of [['openai_gpt54', 'gpt-5.4', 'GPT-5.4'], ['openai_gpt61sol', 'gpt-6.1-sol', 'GPT-6.1 Sol']]) await db.query(`INSERT INTO ai_models (id, provider_id, model_name, display_name, input_price_per_1m, output_price_per_1m, context_window, tier, active) VALUES ($1,'openai',$2,$3,0,0,128000,'strong',true) ON CONFLICT (id) DO UPDATE SET model_name=$2, display_name=$3, active=true`, [id, name, label]);
  const agents = ['instagram-reel-writer','tiktok-short-writer','instagram-carousel-writer','x-post-writer','x-thread-writer','linkedin-post-writer','youtube-long-form-writer','hook-filler','hook-engine','rewrite-hook','scrape-rewriter','waterfall','editor','pillar-analyzer','pillar-sharpener','waterfall-instagram-reel','waterfall-instagram-carousel','waterfall-tiktok-short','waterfall-youtube-long','waterfall-x-post','waterfall-x-thread','waterfall-linkedin-post','transcript-to-piece','carousel-writer','carousel-slide-writer','analyze-and-waterfall','creator-ideas','creator-brief'];
  for (const a of agents) await db.query(`INSERT INTO agent_model_bindings (agent_name, model_id, temperature, max_tokens) VALUES ($1,'openai_gpt54',0.7,4000) ON CONFLICT (agent_name) DO UPDATE SET model_id='openai_gpt54'`, [a]);
  const { rows } = await db.query(`SELECT agent_name, model_id FROM agent_model_bindings WHERE model_id='openai_gpt54' ORDER BY 1`);
  console.log(`Bound to GPT-5.4: ${rows.map((r) => r.agent_name).join(', ')}`);
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
