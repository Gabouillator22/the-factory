require('dotenv').config();
const { Client } = require('pg');

(async () => {
  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();
  await client.query('ALTER TABLE ideas ADD COLUMN IF NOT EXISTS waterfall_run_id TEXT');
  await client.query('ALTER TABLE pieces ADD COLUMN IF NOT EXISTS waterfall_run_id TEXT');
  await client.query('CREATE INDEX IF NOT EXISTS idx_ideas_waterfall_run ON ideas(waterfall_run_id)');
  await client.query('CREATE INDEX IF NOT EXISTS idx_pieces_waterfall_run ON pieces(waterfall_run_id)');
  console.log('waterfall run tracking ready');
  await client.end();
})().catch((error) => { console.error(error); process.exit(1); });
