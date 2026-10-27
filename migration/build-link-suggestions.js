const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await db.query(`CREATE TABLE IF NOT EXISTS link_suggestions (id TEXT PRIMARY KEY, relation_key TEXT NOT NULL, from_type TEXT NOT NULL, from_id TEXT NOT NULL, to_type TEXT NOT NULL, to_id TEXT NOT NULL, score REAL NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(relation_key,from_id,to_id))`);
    const orphanPieces = await db.query(`SELECT count(*)::int AS count FROM pieces WHERE pillar_id IS NULL AND idea_id IS NULL`);
    const orphanHooks = await db.query(`SELECT count(*)::int AS count FROM pieces p WHERE NOT EXISTS (SELECT 1 FROM piece_hooks ph WHERE ph.piece_id=p.id) AND p.hook_id IS NULL`);
    await db.query(`INSERT INTO link_suggestions(id,relation_key,from_type,from_id,to_type,to_id,score)
      SELECT 'ls_'||md5(p.id||i.id),'content.pillar','content',p.id,'pillar',i.id,similarity(COALESCE(p.title,''),COALESCE(i.title,''))+similarity(COALESCE(p.angle,''),COALESCE(i.angle,''))
      FROM pieces p CROSS JOIN LATERAL (SELECT id,title,angle FROM ideas i WHERE p.pillar_id IS NULL AND p.idea_id IS NULL AND (similarity(COALESCE(p.title,''),COALESCE(i.title,''))>=.25 OR similarity(COALESCE(p.angle,''),COALESCE(i.angle,''))>=.25) ORDER BY similarity(COALESCE(p.title,''),COALESCE(i.title,''))+similarity(COALESCE(p.angle,''),COALESCE(i.angle,'')) DESC LIMIT 3) i
      WHERE p.pillar_id IS NULL AND p.idea_id IS NULL ON CONFLICT DO NOTHING`);
    await db.query(`INSERT INTO link_suggestions(id,relation_key,from_type,from_id,to_type,to_id,score)
      SELECT 'ls_'||md5(p.id||h.id),'content.hooks','content',p.id,'hook',h.id,similarity(h.text,COALESCE(p.title,''))
      FROM pieces p CROSS JOIN LATERAL (SELECT id,text FROM hooks h WHERE h.is_template=false AND similarity(h.text,COALESCE(p.title,''))>=.25 ORDER BY similarity(h.text,COALESCE(p.title,'')) DESC LIMIT 3) h
      WHERE NOT EXISTS (SELECT 1 FROM piece_hooks ph WHERE ph.piece_id=p.id) AND p.hook_id IS NULL ON CONFLICT DO NOTHING`);
    console.log(JSON.stringify({ orphanContent: orphanPieces.rows[0].count, orphanHooks: orphanHooks.rows[0].count, suggestions: (await db.query(`SELECT count(*)::int AS count FROM link_suggestions`)).rows[0].count }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
