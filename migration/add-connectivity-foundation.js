const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await db.query(`
      CREATE TABLE IF NOT EXISTS waterfall_runs (
        id TEXT PRIMARY KEY,
        source_type TEXT NOT NULL,
        source_id TEXT NOT NULL,
        agent_run_id TEXT,
        created_by TEXT NOT NULL DEFAULT 'human',
        params JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await db.query(`CREATE INDEX IF NOT EXISTS idx_waterfall_runs_source ON waterfall_runs(source_type, source_id)`);
    await db.query(`CREATE TABLE IF NOT EXISTS competitor_accounts (
      id TEXT PRIMARY KEY, competitor_id TEXT NOT NULL REFERENCES competitors(id) ON DELETE CASCADE,
      platform TEXT NOT NULL, handle TEXT NOT NULL, profile_url TEXT, followers INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(competitor_id, platform, handle)
    )`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS source_scraped_id TEXT`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS category TEXT`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT false`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS placeholders TEXT[] NOT NULL DEFAULT '{}'`);
    await db.query(`CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), actor TEXT NOT NULL DEFAULT 'human',
      action TEXT NOT NULL, relation_key TEXT, from_id TEXT, to_id TEXT, metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    )`);
    await db.query(`CREATE TABLE IF NOT EXISTS link_suggestions (
      id TEXT PRIMARY KEY, relation_key TEXT NOT NULL, from_type TEXT NOT NULL, from_id TEXT NOT NULL,
      to_type TEXT NOT NULL, to_id TEXT NOT NULL, score REAL NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(relation_key, from_id, to_id)
    )`);
    await db.query(`ALTER TABLE piece_status_events ADD COLUMN IF NOT EXISTS reason TEXT`);
    await db.query(`CREATE TABLE IF NOT EXISTS idea_status_events (
      id TEXT PRIMARY KEY, idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      from_status TEXT, to_status TEXT NOT NULL, actor TEXT NOT NULL DEFAULT 'import', reason TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    console.log('connectivity foundation ready');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
