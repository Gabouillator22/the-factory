require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

function clean(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.trim() || null;
  return null;
}

(async () => {
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  await db.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMP');
  await db.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS comments INTEGER');
  await db.query('ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS airtable_fields JSONB NOT NULL DEFAULT \'{}\'::jsonb');
  const postsResult = await db.query(`UPDATE scraped_posts SET title=COALESCE(NULLIF(airtable_fields->>'Post',''),title), published_at=COALESCE(NULLIF(airtable_fields->>'Published At','')::timestamp,published_at), comments=COALESCE(NULLIF(airtable_fields->>'Comments','')::integer,comments) WHERE airtable_fields <> '{}'::jsonb`);
  await db.query(`INSERT INTO transcripts (id, external_ref, language, text, topics, source_type, created_at) SELECT 'tr_'||airtable_id, airtable_id, 'en', airtable_fields->>'Transcript', '{}', 'competitor', now() FROM scraped_posts WHERE NULLIF(airtable_fields->>'Transcript','') IS NOT NULL ON CONFLICT (id) DO UPDATE SET text=EXCLUDED.text`);
  const linkResult = await db.query(`UPDATE scraped_posts SET transcript_id='tr_'||airtable_id WHERE NULLIF(airtable_fields->>'Transcript','') IS NOT NULL`);
  console.log(JSON.stringify({ postsUpdated: postsResult.rowCount, transcriptsLinked: linkResult.rowCount }, null, 2));
  await db.end();
})().catch((error) => { console.error(error); process.exit(1); });
