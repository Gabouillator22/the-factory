const crypto = require('crypto');
const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS piece_status_events (id TEXT PRIMARY KEY, piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE, from_status TEXT, to_status TEXT NOT NULL, actor TEXT NOT NULL DEFAULT 'import', reason TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await db.query(`CREATE TABLE IF NOT EXISTS idea_status_events (id TEXT PRIMARY KEY, idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE, from_status TEXT, to_status TEXT NOT NULL, actor TEXT NOT NULL DEFAULT 'import', reason TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    const pieces = await db.query(`INSERT INTO piece_status_events (id,piece_id,from_status,to_status,actor,reason) SELECT 'pse_'||p.id,p.id,NULL,p.status::text,'import','historical status backfill' FROM pieces p WHERE NOT EXISTS (SELECT 1 FROM piece_status_events e WHERE e.piece_id=p.id) RETURNING id`);
    const ideas = await db.query(`INSERT INTO idea_status_events (id,idea_id,from_status,to_status,actor,reason) SELECT 'ise_'||i.id,i.id,NULL,i.status::text,'import','historical status backfill' FROM ideas i WHERE NOT EXISTS (SELECT 1 FROM idea_status_events e WHERE e.idea_id=i.id) RETURNING id`);
    console.log(JSON.stringify({ pieceEvents: pieces.rowCount, ideaEvents: ideas.rowCount }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
