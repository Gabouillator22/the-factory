const crypto = require('crypto');
const { connect } = require('./_db');

function normalized(name) { return String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function handleFor(name, handle) { return handle || `@${String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '')}`; }

async function main() {
  const db = await connect();
  try {
    const competitors = (await db.query(`SELECT id,name,handle,profile_url FROM competitors ORDER BY id`)).rows;
    const groups = new Map();
    for (const row of competitors) if (row.name !== '(empty record)' && normalized(row.name)) (groups.get(normalized(row.name)) || groups.set(normalized(row.name), []).get(normalized(row.name))).push(row);
    let merged = 0;
    for (const rows of groups.values()) {
      const canonical = rows.find((row) => row.handle) || rows[0];
      for (const row of rows) {
        const platforms = (await db.query(`SELECT DISTINCT platform::text AS platform FROM scraped_posts WHERE competitor_id=$1`, [row.id])).rows.map((x) => x.platform).filter(Boolean);
        const effectivePlatforms = platforms.length ? platforms : ['unknown'];
        for (const platform of effectivePlatforms) {
          const handle = handleFor(row.name, row.handle);
          await db.query(`INSERT INTO competitor_accounts (id,competitor_id,platform,handle,profile_url) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (competitor_id,platform,handle) DO UPDATE SET profile_url=COALESCE(competitor_accounts.profile_url,EXCLUDED.profile_url)`, [`acct_${crypto.randomUUID()}`, canonical.id, platform, handle, row.profile_url || null]);
        }
        if (row.id !== canonical.id) {
          await db.query(`UPDATE scraped_posts SET competitor_id=$1 WHERE competitor_id=$2`, [canonical.id, row.id]);
          await db.query(`UPDATE ideas SET source_competitor_id=$1 WHERE source_competitor_id=$2`, [canonical.id, row.id]);
          await db.query(`DELETE FROM competitors WHERE id=$1`, [row.id]);
          merged++;
        }
      }
    }
    const empty = await db.query(`SELECT id FROM competitors WHERE name='(empty record)' OR trim(name)=''`);
    for (const row of empty.rows) {
      await db.query(`UPDATE scraped_posts SET competitor_id=NULL WHERE competitor_id=$1`, [row.id]);
      await db.query(`UPDATE ideas SET source_competitor_id=NULL WHERE source_competitor_id=$1`, [row.id]);
      await db.query(`DELETE FROM competitors WHERE id=$1`, [row.id]);
    }
    console.log(JSON.stringify({ merged, removedEmpty: empty.rowCount, competitors: (await db.query(`SELECT count(*)::int AS count FROM competitors`)).rows[0].count, accounts: (await db.query(`SELECT count(*)::int AS count FROM competitor_accounts`)).rows[0].count }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
