// Idempotent: assigns local roster tiles to cast members and the character that have no portrait yet.
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    const cast = await db.query('SELECT key FROM life_cast WHERE portrait_url IS NULL');
    for (const { key } of cast.rows) await db.query('UPDATE life_cast SET portrait_url = $1 WHERE key = $2 AND portrait_url IS NULL', [`/cast/${key}.jpg`, key]);
    const ch = await db.query("UPDATE life_character SET portrait_url = '/cast/player.jpg' WHERE portrait_url IS NULL RETURNING id");
    console.log(`cast portraits set: ${cast.rows.length}, character set: ${ch.rowCount}`);
  } finally { await db.end?.(); process.exit(0); }
})().catch((e) => { console.error(e); process.exit(1); });
