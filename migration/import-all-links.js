// Rapatrie tous les liens Airtable (Helios) encore absents de Supabase, en batch.
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
const DIR = "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results/";
const load = (f) => JSON.parse(fs.readFileSync(DIR + f, "utf8")).records;
const links = (r, k) => (Array.isArray(r.fields[k]) ? r.fields[k].filter((x) => typeof x === "string") : []);

const IG = load("mcp-airtable-list_records-1792235854671.txt");
const X = load("mcp-airtable-list_records-1792235854858.txt");
const IDEAS = load("mcp-airtable-list_records-1792235795250.txt");
const IGS = load("mcp-airtable-list_records-1792235794138.txt");
const YTS = load("mcp-airtable-list_records-1792235791300.txt");
const HOOKS = load("mcp-airtable-list_records-1792235796709.txt");

async function batchUpdate(c, table, setSql, cols, rows) {
  let n = 0;
  for (let i = 0; i < rows.length; i += 150) {
    const part = rows.slice(i, i + 150);
    const vals = [];
    const ph = part.map((row, ri) => {
      vals.push(...row);
      return "(" + row.map((_, ci) => `$${ri * row.length + ci + 1}`).join(",") + ")";
    });
    const r = await c.query(
      `UPDATE ${table} t SET ${setSql} FROM (VALUES ${ph.join(",")}) AS v(${cols.join(",")}) WHERE t.id = v.id`,
      vals
    );
    n += r.rowCount;
  }
  return n;
}

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS source_scraped_id TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS production_week_id TEXT;
    CREATE TABLE IF NOT EXISTS piece_hooks (
      piece_id TEXT NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
      hook_id TEXT NOT NULL REFERENCES hooks(id) ON DELETE CASCADE,
      position INTEGER DEFAULT 0,
      linked_at TIMESTAMP DEFAULT now(),
      PRIMARY KEY (piece_id, hook_id)
    );
  `);

  const ids = async (sql) => new Set((await c.query(sql)).rows.map((r) => r.id));
  const pieceIds = await ids(`SELECT id FROM pieces`);
  const ideaIds = await ids(`SELECT id FROM ideas`);
  const scrapedIds = await ids(`SELECT id FROM scraped_posts`);
  const compIds = await ids(`SELECT id FROM competitors`);
  const weekIds = await ids(`SELECT id FROM weekly_plans`);
  const hookIds = await ids(`SELECT id FROM hooks`);
  const structIds = await ids(`SELECT id FROM script_structures_lib`);
  const out = {};

  // 1. YouTube scraped -> competitor (348)
  const ytComp = YTS.map((r) => ["scr_yt_" + r.id, "comp_" + (links(r, "Competitor")[0] || "")])
    .filter(([id, comp]) => scrapedIds.has(id) && compIds.has(comp));
  out.youtube_scraped_linked_to_creator = await batchUpdate(c, "scraped_posts", "competitor_id = v.comp", ["id", "comp"], ytComp);

  // 2. pieces -> idea (des deux côtés : pièce.Idea et idée.Instagram/X/Youtube)
  const pieceIdea = new Map();
  for (const r of IG) { const i = links(r, "Idea")[0]; if (i) pieceIdea.set("pc_ig_" + r.id, "idea_" + i); }
  for (const r of X) { const i = links(r, "Ideas")[0]; if (i) pieceIdea.set("pc_x_" + r.id, "idea_" + i); }
  for (const r of IDEAS) {
    for (const p of links(r, "Instagram")) if (!pieceIdea.has("pc_ig_" + p)) pieceIdea.set("pc_ig_" + p, "idea_" + r.id);
    for (const p of links(r, "X")) if (!pieceIdea.has("pc_x_" + p)) pieceIdea.set("pc_x_" + p, "idea_" + r.id);
    for (const p of links(r, "Youtube")) if (!pieceIdea.has("pc_yt_" + p)) pieceIdea.set("pc_yt_" + p, "idea_" + r.id);
  }
  const pi = [...pieceIdea].filter(([p, i]) => pieceIds.has(p) && ideaIds.has(i));
  out.pieces_linked_to_idea = await batchUpdate(c, "pieces", "idea_id = COALESCE(t.idea_id, v.idea)", ["id", "idea"], pi);

  // 3. piece -> piece (X dérivé d'un carrousel IG, et IG.X)
  const parent = new Map();
  for (const r of X) { const s = links(r, "Source Carousel")[0]; if (s) parent.set("pc_x_" + r.id, "pc_ig_" + s); }
  for (const r of IG) for (const xid of links(r, "X")) if (!parent.has("pc_x_" + xid)) parent.set("pc_x_" + xid, "pc_ig_" + r.id);
  const pp = [...parent].filter(([a, b]) => pieceIds.has(a) && pieceIds.has(b));
  out.pieces_linked_to_parent_piece = await batchUpdate(c, "pieces", "parent_piece_id = COALESCE(t.parent_piece_id, v.parent)", ["id", "parent"], pp);

  // 4. piece -> scraped source (IG.Instagram Scraping + Scraping."New Post ")
  const pieceSrc = new Map();
  for (const r of IG) { const s = links(r, "Instagram Scraping")[0]; if (s) pieceSrc.set("pc_ig_" + r.id, "scr_ig_" + s); }
  for (const r of IGS) for (const p of links(r, "New Post ")) if (!pieceSrc.has("pc_ig_" + p)) pieceSrc.set("pc_ig_" + p, "scr_ig_" + r.id);
  const ps = [...pieceSrc].filter(([p, s]) => pieceIds.has(p) && scrapedIds.has(s));
  out.pieces_linked_to_scraped_source = await batchUpdate(c, "pieces", "source_scraped_id = v.src", ["id", "src"], ps);

  // 5. idea -> scraped IG source (Ideas.Instagram Scraped Post + Scraping.Ideas)
  const ideaSrc = new Map();
  for (const r of IDEAS) { const s = links(r, "Instagram Scraped Post")[0]; if (s) ideaSrc.set("idea_" + r.id, "scr_ig_" + s); }
  for (const r of IGS) for (const i of links(r, "Ideas")) if (!ideaSrc.has("idea_" + i)) ideaSrc.set("idea_" + i, "scr_ig_" + r.id);
  const is = [...ideaSrc].filter(([i, s]) => ideaIds.has(i) && scrapedIds.has(s));
  out.ideas_linked_to_ig_scraped = await batchUpdate(c, "ideas", "source_scraped_id = COALESCE(t.source_scraped_id, v.src)", ["id", "src"], is);
  // et propage le créateur du post vers l'idée si absent
  await c.query(`UPDATE ideas i SET source_competitor_id = sp.competitor_id FROM scraped_posts sp
                 WHERE i.source_scraped_id = sp.id AND i.source_competitor_id IS NULL AND sp.competitor_id IS NOT NULL`);

  // 6. piece -> semaine de production
  const pw = IG.map((r) => ["pc_ig_" + r.id, "wk_" + (links(r, "Production Week")[0] || "")])
    .filter(([p, w]) => pieceIds.has(p) && weekIds.has(w));
  out.pieces_linked_to_production_week = await batchUpdate(c, "pieces", "production_week_id = v.wk", ["id", "wk"], pw);

  // 7. piece -> script structure
  const st = IG.map((r) => ["pc_ig_" + r.id, "ss_" + (links(r, "Script Structures")[0] || "")])
    .filter(([p, s]) => pieceIds.has(p) && structIds.has(s));
  out.pieces_linked_to_structure = await batchUpdate(c, "pieces", "structure_id = COALESCE(t.structure_id, v.st)", ["id", "st"], st);

  // 8. hooks <-> pieces (table pivot, depuis les deux côtés)
  const ph = new Set();
  for (const r of IG) for (const h of links(r, "Hook Database")) ph.add(`pc_ig_${r.id}|hook_${h}`);
  for (const r of HOOKS) for (const p of links(r, "Instagram Post")) ph.add(`pc_ig_${p}|hook_${r.id}`);
  let hl = 0;
  for (const pair of ph) {
    const [p, h] = pair.split("|");
    if (!pieceIds.has(p) || !hookIds.has(h)) continue;
    const r = await c.query(`INSERT INTO piece_hooks (piece_id, hook_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [p, h]);
    hl += r.rowCount;
  }
  out.piece_hook_links = hl;
  await c.query(`UPDATE pieces p SET hook_id = ph.hook_id FROM (SELECT DISTINCT ON (piece_id) piece_id, hook_id FROM piece_hooks ORDER BY piece_id, position) ph
                 WHERE p.id = ph.piece_id AND p.hook_id IS NULL`);
  await c.query(`UPDATE hooks h SET uses_count = sub.n FROM (SELECT hook_id, count(*) n FROM piece_hooks GROUP BY hook_id) sub WHERE h.id = sub.hook_id`);

  // 9. hérite le pilier de l'idée quand la pièce n'en a pas
  const r9 = await c.query(`UPDATE pieces p SET pillar_id = i.pillar_id FROM ideas i WHERE p.idea_id = i.id AND p.pillar_id IS NULL AND i.pillar_id IS NOT NULL`);
  out.pieces_inherited_pillar = r9.rowCount;

  const nullComp = await c.query(`SELECT platform, count(*) FROM scraped_posts WHERE competitor_id IS NULL GROUP BY platform`);
  console.table(out);
  console.log("scraped posts still without creator:", nullComp.rows);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
