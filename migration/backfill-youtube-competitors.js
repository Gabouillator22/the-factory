require('dotenv').config();
const fs = require('fs');
const { Client } = require('pg');

const resultsDir = '/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results';
const sourceFile = `${resultsDir}/mcp-airtable-list_records-1792235791300.txt`;

(async () => {
  const records = JSON.parse(fs.readFileSync(sourceFile, 'utf8')).records;
  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();
  const rows = [];
  for (const record of records) {
    const fields = record.fields || {};
    const competitorRecordId = Array.isArray(fields.Competitor) ? fields.Competitor[0] : null;
    if (!competitorRecordId) continue;
    rows.push([`scr_yt_${record.id}`, `comp_${competitorRecordId}`]);
  }
  const values = rows.flat();
  const placeholders = rows.map((_, index) => `($${index * 2 + 1}, $${index * 2 + 2})`).join(',');
  const result = await client.query(`UPDATE scraped_posts AS sp SET competitor_id = v.competitor_id FROM (VALUES ${placeholders}) AS v(id, competitor_id) WHERE sp.id = v.id AND sp.competitor_id IS DISTINCT FROM v.competitor_id`, values);
  const counts = await client.query(`
    SELECT c.name, c.id, count(sp.id)::int AS posts
    FROM competitors c
    LEFT JOIN scraped_posts sp ON sp.competitor_id = c.id
    GROUP BY c.id, c.name
    ORDER BY posts DESC, c.name
  `);
  console.table(counts.rows);
  console.log(`Updated ${result.rowCount} YouTube competitor links.`);
  await client.end();
})().catch((error) => { console.error(error); process.exit(1); });
