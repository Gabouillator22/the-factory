const { connect } = require('./_db');
(async () => { const db = await connect(); try { await db.query('ALTER TABLE script_structures_lib ADD COLUMN IF NOT EXISTS spec JSONB'); await db.query('ALTER TABLE ctas ADD COLUMN IF NOT EXISTS promise TEXT'); console.log('Writing columns ready'); } finally { await db.end(); } })().catch((error) => { console.error(error); process.exit(1); });
