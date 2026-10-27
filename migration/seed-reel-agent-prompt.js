const fs = require('fs');
const path = require('path');
const { connect } = require('./_db');

async function main() {
  const prompt = fs.readFileSync(path.join(process.cwd(), 'prompts', 'instagram-reel-writer.md'), 'utf8');
  const db = await connect();
  try {
    await db.query(`INSERT INTO settings (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, ['agent_prompt_instagram-reel-writer', JSON.stringify(prompt)]);
    console.log('Instagram Reel writer prompt installed');
  } finally {
    await db.end();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
