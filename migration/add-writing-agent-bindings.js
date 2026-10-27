const { connect } = require('./_db');

const agents = [
  'instagram-reel-writer',
  'youtube-long-form-writer',
  'instagram-carousel-writer',
  'x-thread-writer',
  'x-post-writer',
  'linkedin-post-writer',
  'tiktok-short-writer',
];

async function main() {
  const db = await connect();
  try {
    for (const agentName of agents) {
      await db.query(
        `INSERT INTO agent_model_bindings (agent_name, model_id)
         VALUES ($1, 'openai_gpt4o') ON CONFLICT (agent_name) DO NOTHING`,
        [agentName],
      );
    }
    console.log(`Writing agent bindings ready: ${agents.length}`);
  } finally {
    await db.end();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
