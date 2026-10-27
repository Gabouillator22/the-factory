const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS ai_analysis JSONB');
    console.log('scraped_posts.ai_analysis is ready');
  } finally {
    await db.end();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
