const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ');
    await db.query('CREATE INDEX IF NOT EXISTS scraped_posts_deleted_at_idx ON scraped_posts (deleted_at)');
    console.log('Scraped post archive column ready');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
