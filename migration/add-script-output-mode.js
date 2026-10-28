// Idempotent: scripts can now be generated as a full written script or as a bullet-point talking
// frame (notes to speak from on camera, not a verbatim read). Defaults existing rows to 'script'.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TABLE public.scripts ADD COLUMN IF NOT EXISTS output_mode text NOT NULL DEFAULT 'script'`);
  console.log('scripts.output_mode column ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
