const crypto = require('crypto');
const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    const roots = await db.query(`SELECT root.id, root.title FROM ideas root WHERE root.parent_idea_id IS NULL AND EXISTS (SELECT 1 FROM ideas child WHERE child.parent_idea_id=root.id) ORDER BY root.created_at, root.id`);
    const existing = await db.query(`SELECT source_id FROM waterfall_runs WHERE source_type='idea' AND created_by='airtable_import'`);
    const existingIds = new Set(existing.rows.map((row) => row.source_id));
    const pending = roots.rows.filter((root) => !existingIds.has(root.id));
    if (pending.length) {
      const values = [];
      const params = [];
      pending.forEach((root, index) => {
        const offset = index * 3;
        values.push(`($${offset + 1},'idea',$${offset + 2},'airtable_import',$${offset + 3})`);
        params.push(`wfr_${crypto.randomUUID()}`, root.id, JSON.stringify({ historical: true, sourceTitle: root.title }));
      });
      await db.query(`INSERT INTO waterfall_runs (id, source_type, source_id, created_by, params) VALUES ${values.join(',')}`, params);
    }
    await db.query(`UPDATE ideas child SET waterfall_run_id=run.id FROM ideas root JOIN waterfall_runs run ON run.source_type='idea' AND run.source_id=root.id AND run.created_by='airtable_import' WHERE (child.id=root.id OR child.parent_idea_id=root.id) AND child.parent_idea_id IS NULL`);
    await db.query(`UPDATE ideas child SET waterfall_run_id=run.id FROM ideas root JOIN waterfall_runs run ON run.source_type='idea' AND run.source_id=root.id AND run.created_by='airtable_import' WHERE child.parent_idea_id=root.id`);
    await db.query(`UPDATE pieces p SET waterfall_run_id=run.id FROM ideas root JOIN waterfall_runs run ON run.source_type='idea' AND run.source_id=root.id AND run.created_by='airtable_import' WHERE p.idea_id=root.id OR p.idea_id IN (SELECT child.id FROM ideas child WHERE child.parent_idea_id=root.id)`);
    const created = pending.length;
    console.log(JSON.stringify({ rootIdeas: roots.rowCount, runsCreated: created }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
