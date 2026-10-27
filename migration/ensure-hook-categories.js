const { connect } = require('./_db');
async function main() { const db = await connect(); try { const result = await db.query(`UPDATE hooks SET category=COALESCE(category,type,'uncategorized') WHERE category IS NULL RETURNING id`); console.log(JSON.stringify({filled:result.rowCount})); } finally { await db.end(); } }
main().catch((error) => { console.error(error); process.exit(1); });
