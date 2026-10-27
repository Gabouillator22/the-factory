/* Backfill only exact, unique title matches. Never guesses across duplicates. */
require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

(async () => {
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  const result = await db.query(`
    UPDATE ideas i SET source_scraped_id = matches.scraped_id, source_ref = COALESCE(i.source_ref, matches.url), updated_at = now()
    FROM (
      SELECT i2.id AS idea_id, min(s.id) AS scraped_id, min(s.url) AS url
      FROM ideas i2 JOIN scraped_posts s ON lower(trim(i2.title)) = lower(trim(s.title))
      WHERE i2.source_type = 'scraped' AND i2.source_scraped_id IS NULL
        AND i2.title IS NOT NULL AND i2.title <> '(untitled)'
      GROUP BY i2.id
      HAVING count(s.id) = 1
    ) matches
    WHERE i.id = matches.idea_id
  `);
  console.log(JSON.stringify({ linked: result.rowCount }));
  await db.end();
})().catch((error) => { console.error(error); process.exit(1); });
