// Idempotent migration for replay-safe LYFE mutations. Expired records are ignored and pruned on insert.
const { connect } = require('./_db');
(async () => {
  const db = await connect();
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS life_idempotency (
      idempotency_key TEXT PRIMARY KEY,
      response JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '48 hours')
    )`);
    await db.query('CREATE INDEX IF NOT EXISTS life_idempotency_expires_at_idx ON life_idempotency (expires_at)');
    console.log('life_idempotency ready.');
  } finally { await db.end?.(); }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
