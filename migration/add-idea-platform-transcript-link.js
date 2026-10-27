require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
const client = new Client({ connectionString });
(async () => {
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE ideas ADD COLUMN IF NOT EXISTS platform "Platform"');
    await client.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS transcript_id TEXT REFERENCES transcripts(id)');
    await client.query('COMMIT');
    console.log('Idea platform and scraped transcript link ready.');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { await client.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
