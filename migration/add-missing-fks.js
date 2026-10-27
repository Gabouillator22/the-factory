const { connect } = require('./_db');

const constraints = [
  ['ideas', 'parent_idea_id', 'ideas', 'id', 'ideas_parent_idea_fk'],
  ['ideas', 'source_competitor_id', 'competitors', 'id', 'ideas_source_competitor_fk'],
  ['ideas', 'source_scraped_id', 'scraped_posts', 'id', 'ideas_source_scraped_fk'],
  ['pieces', 'parent_piece_id', 'pieces', 'id', 'pieces_parent_piece_fk'],
  ['pieces', 'source_scraped_id', 'scraped_posts', 'id', 'pieces_source_scraped_fk'],
  ['pieces', 'production_week_id', 'weekly_plans', 'id', 'pieces_production_week_fk'],
  ['ideas', 'waterfall_run_id', 'waterfall_runs', 'id', 'ideas_waterfall_run_fk'],
  ['pieces', 'waterfall_run_id', 'waterfall_runs', 'id', 'pieces_waterfall_run_fk'],
  ['hooks', 'source_scraped_id', 'scraped_posts', 'id', 'hooks_source_scraped_fk'],
];

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS waterfall_runs (
      id TEXT PRIMARY KEY, source_type TEXT NOT NULL, source_id TEXT NOT NULL,
      agent_run_id TEXT, created_by TEXT NOT NULL DEFAULT 'human',
      params JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS source_scraped_id TEXT`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS category TEXT`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT false`);
    await db.query(`ALTER TABLE hooks ADD COLUMN IF NOT EXISTS placeholders TEXT[] NOT NULL DEFAULT '{}'`);

    const duplicateColumns = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'scripts' AND column_name IN ('structure_id', 'framework_id')
    `);
    if (duplicateColumns.rows.some((row) => row.column_name === 'structure_id')) {
      await db.query(`UPDATE scripts SET structure_lib_id = COALESCE(structure_lib_id, structure_id) WHERE structure_id IS NOT NULL`);
      await db.query(`ALTER TABLE scripts DROP COLUMN IF EXISTS structure_id`);
    }
    if (duplicateColumns.rows.some((row) => row.column_name === 'framework_id')) {
      await db.query(`ALTER TABLE scripts DROP COLUMN IF EXISTS framework_id`);
    }

    for (const [table, column, target, targetColumn, name] of constraints) {
      const orphaned = await db.query(
        `SELECT ${column} AS id, count(*)::int AS ref_count FROM ${table} x
         WHERE ${column} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${target} y WHERE y.${targetColumn}=x.${column})
         GROUP BY ${column} ORDER BY ref_count DESC LIMIT 100`
      );
      const orphanCount = orphaned.rows.reduce((sum, row) => sum + row.ref_count, 0);
      if (orphaned.rows.length) console.log(`${table}.${column}: ${orphanCount} orphaned values`, orphaned.rows);
      await db.query(`UPDATE ${table} x SET ${column}=NULL WHERE ${column} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${target} y WHERE y.${targetColumn}=x.${column})`);
      await db.query(`DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${name}') THEN
          ALTER TABLE ${table} ADD CONSTRAINT ${name} FOREIGN KEY (${column}) REFERENCES ${target}(${targetColumn}) ON DELETE SET NULL;
        END IF;
      END $$`);
    }
    console.log('missing foreign keys repaired and declared');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
