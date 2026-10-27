const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    const exists = await db.query(`SELECT to_regclass('public.idea_status_events') AS table_name`);
    if (!exists.rows[0].table_name) return console.log('idea_status_events does not exist');
    const count = await db.query(`SELECT count(*)::int AS count FROM idea_status_events`);
    if (count.rows[0].count !== 0) throw new Error(`Refusing to drop idea_status_events: ${count.rows[0].count} rows exist`);
    await db.query(`DROP TABLE idea_status_events`);
    console.log('idea_status_events dropped: table was empty');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
