const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    const rows = await db.query(`SELECT count(*)::int AS count FROM idea_status_events WHERE actor='import' AND reason='historical status backfill'`);
    const all = await db.query(`SELECT count(*)::int AS count FROM idea_status_events`);
    if (rows.rows[0].count !== all.rows[0].count) throw new Error('Refusing cleanup: idea_status_events contains non-backfill rows');
    await db.query(`DELETE FROM idea_status_events WHERE actor='import' AND reason='historical status backfill'`);
    console.log(JSON.stringify({ removed: rows.rows[0].count }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
