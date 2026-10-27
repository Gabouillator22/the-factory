// Idempotent: a piece needs an explicit "what the viewer walks away with" field, distinct from
// angle (the approach) and why (the urgency). Without it, nothing forces the script to deliver a
// concrete, nameable takeaway — Gabriel's "what's in it for me" test.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.pieces ADD COLUMN IF NOT EXISTS resolution text`);
  console.log('pieces.resolution column ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
