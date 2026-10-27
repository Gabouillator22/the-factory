const { connect } = require('./_db');

(async () => {
  const db = await connect();
  try {
    await db.query("ALTER TABLE pillars ADD COLUMN IF NOT EXISTS angle TEXT");
    await db.query("ALTER TABLE pillars ADD COLUMN IF NOT EXISTS origin_type TEXT NOT NULL DEFAULT 'manual'");
    await db.query("ALTER TABLE pillars ADD COLUMN IF NOT EXISTS origin_scraped_id TEXT REFERENCES scraped_posts(id) ON DELETE SET NULL");
    await db.query("ALTER TABLE pillars ADD COLUMN IF NOT EXISTS origin_piece_id TEXT REFERENCES pieces(id) ON DELETE SET NULL");
    await db.query("ALTER TABLE pieces ADD COLUMN IF NOT EXISTS legacy_idea_id TEXT");
    await db.query("CREATE UNIQUE INDEX IF NOT EXISTS pieces_legacy_idea_id_key ON pieces(legacy_idea_id) WHERE legacy_idea_id IS NOT NULL");
    await db.query("UPDATE pillars SET origin_type = COALESCE(NULLIF(origin_type, ''), 'manual')");
    console.log('Pillar top-entity columns ready');
  } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
