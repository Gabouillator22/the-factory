require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();

  // Frontière Factory/Nerve : on itère uniquement sur le manifeste Factory, jamais sur le catalogue.
  const tables = require("../db/factory-tables.json").tables;
  const counts = {};
  for (const t of tables) counts[t] = Number((await c.query(`SELECT count(*) FROM "${t}"`)).rows[0].count);

  const fks = (await c.query(`
    SELECT tc.table_name t, kcu.column_name col, ccu.table_name ref
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type='FOREIGN KEY' AND tc.table_schema='public' ORDER BY 1,2`)).rows;

  console.log(`TABLES (${tables.length}) avec nb de lignes:`);
  console.log(tables.map((t) => `${t}=${counts[t]}`).join(", "));

  console.log(`\nFK DECLAREES (${fks.length}) avec taux de remplissage:`);
  const rows = [];
  for (const f of fks) {
    const r = await c.query(`SELECT count(*) total, count("${f.col}") filled FROM "${f.t}"`);
    const total = Number(r.rows[0].total), filled = Number(r.rows[0].filled);
    rows.push({ link: `${f.t}.${f.col} -> ${f.ref}`, filled, total, pct: total ? Math.round((filled / total) * 100) + "%" : "-" });
  }
  console.table(rows);

  // colonnes *_id sans FK déclarée
  const idCols = (await c.query(`
    SELECT table_name t, column_name col FROM information_schema.columns
    WHERE table_schema='public' AND (column_name LIKE '%\\_id' OR column_name LIKE '%\\_ids') ORDER BY 1,2`)).rows;
  const fkSet = new Set(fks.map((f) => `${f.t}.${f.col}`));
  const loose = idCols.filter((x) => !fkSet.has(`${x.t}.${x.col}`) && !["airtable_id", "airtable_rec_id"].includes(x.col));
  console.log("\nCOLONNES *_id SANS FK DECLAREE (liens non protégés):");
  console.log(loose.map((x) => `${x.t}.${x.col}`).join(", "));

  // tables isolées (aucune FK entrante ni sortante)
  const linked = new Set(fks.flatMap((f) => [f.t, f.ref]));
  console.log("\nTABLES SANS AUCUNE FK:", tables.filter((t) => !linked.has(t)).join(", "));

  // tables vides
  console.log("\nTABLES VIDES:", tables.filter((t) => counts[t] === 0).join(", "));

  // cohérence métier
  const q = async (label, sql) => { const r = await c.query(sql); console.log(`${label}:`, JSON.stringify(r.rows[0])); };
  console.log("\nCOHERENCE METIER:");
  await q("pillars racines / dérivés / isolés", `SELECT count(*) FILTER (WHERE parent_idea_id IS NULL AND EXISTS (SELECT 1 FROM ideas c WHERE c.parent_idea_id = i.id)) roots, count(*) FILTER (WHERE parent_idea_id IS NOT NULL) derived, count(*) FILTER (WHERE parent_idea_id IS NULL AND NOT EXISTS (SELECT 1 FROM ideas c WHERE c.parent_idea_id = i.id)) standalone FROM ideas i`);
  await q("pillars sans aucun contenu", `SELECT count(*) n FROM ideas i WHERE NOT EXISTS (SELECT 1 FROM pieces p WHERE p.idea_id = i.id)`);
  await q("contenus sans pillar", `SELECT count(*) n FROM pieces WHERE idea_id IS NULL`);
  await q("contenus sans script", `SELECT count(*) n FROM pieces p WHERE NOT EXISTS (SELECT 1 FROM scripts s WHERE s.piece_id = p.id)`);
  await q("contenus avec hook lié (pivot)", `SELECT count(DISTINCT piece_id) n FROM piece_hooks`);
  await q("hooks utilisés au moins une fois", `SELECT count(*) FILTER (WHERE uses_count > 0) used, count(*) total FROM hooks`);
  await q("scraped sans creator", `SELECT count(*) n FROM scraped_posts WHERE competitor_id IS NULL`);
  await q("scraped avec transcript lié", `SELECT count(transcript_id) n FROM scraped_posts`);
  await q("pillars avec source scraped", `SELECT count(source_scraped_id) n FROM ideas`);
  await q("posts publiés (table posts) vs pieces posted", `SELECT (SELECT count(*) FROM posts) posts, (SELECT count(*) FROM pieces WHERE status='posted') pieces_posted`);
  await q("ai_field_values calculées", `SELECT count(*) n FROM ai_field_values`);
  await q("agent_runs", `SELECT count(*) n FROM agent_runs`);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
