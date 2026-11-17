// Idempotent: private storage for capture photos inside the database (no third-party storage, no public URLs).
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS life_capture_images (
      capture_id TEXT PRIMARY KEY REFERENCES life_captures(id) ON DELETE CASCADE,
      mime TEXT NOT NULL,
      bytes BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    const r = await db.query('SELECT count(*)::int n FROM life_capture_images');
    console.log(JSON.stringify({ life_capture_images: r.rows[0].n }));
  } finally { await db.end?.(); }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
