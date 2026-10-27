// Idempotent: null out the literal string "[object Object]" left by an earlier import bug
// (a JS object was concatenated into a string instead of JSON.stringify'd). This is pure garbage
// data with zero information, not content loss. Safe to run repeatedly; only touches exact matches.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  const targets = [['ideas', 'raw_text'], ['pillars', 'belief_statement'], ['pieces', 'notes_text']];
  for (const [table, col] of targets) {
    const { rowCount } = await db.query(`UPDATE ${table} SET ${col} = NULL WHERE ${col} = '[object Object]'`);
    console.log(`${table}.${col}: cleared ${rowCount} corrupted rows`);
  }
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
