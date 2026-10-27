const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE pieces ADD COLUMN IF NOT EXISTS delivery_mode TEXT');
    console.log('Piece delivery mode column ready (existing rows preserved)');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
