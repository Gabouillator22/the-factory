const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS location JSONB');
  await db.query('ALTER TABLE life_captures ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION');
  await db.query('ALTER TABLE life_captures ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION');
  console.log('Lifesium map fields ready');
} finally { await db.end(); } })().catch((error) => { console.error(error); process.exitCode = 1; });
