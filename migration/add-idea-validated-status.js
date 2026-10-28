// Idempotent: new piece status "idea_validated" between idea and writing. `idea` stays the starting
// point of every piece; `idea_validated` means Gabriel chose it and it can go into production.
// ALTER TYPE ... ADD VALUE cannot run inside a transaction, so this runs as a single statement.
const { connect } = require('./_db');
(async () => { const db = await connect(); try {
  await db.query(`ALTER TYPE "PieceStatus" ADD VALUE IF NOT EXISTS 'idea_validated' AFTER 'idea'`);
  console.log('PieceStatus idea_validated ready');
} finally { await db.end(); } })().catch((e) => { console.error(e); process.exit(1); });
