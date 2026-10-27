// Complète les pièces IG + X avec les champs Airtable jamais migrés : vrai titre (Post), texte du tweet,
// angle/who/pain/why, archétype, notes, lien pilier et hook d'origine.
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
const DIR = "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results/";

function val(x) {
  if (x == null) return null;
  if (typeof x === "string") return x.trim() || null;
  if (typeof x === "number") return String(x);
  if (Array.isArray(x)) return x.map(val).filter(Boolean).join(", ") || null;
  if (typeof x === "object") {
    if (x.state) return typeof x.value === "string" ? x.value : null;
    if (x.name) return x.name;
  }
  return null;
}
const first = (x) => (Array.isArray(x) && typeof x[0] === "string" ? x[0] : null);

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS angle TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS who TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS pain TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS why TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS archetype TEXT;
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS notes_text TEXT;
  `);
  const pillarIds = new Set((await c.query(`SELECT id FROM pillars`)).rows.map((r) => r.id));
  const hookIds = new Set((await c.query(`SELECT id FROM hooks`)).rows.map((r) => r.id));

  const sets = [
    { file: "mcp-airtable-list_records-1792235854671.txt", prefix: "pc_ig_", kind: "ig" },
    { file: "mcp-airtable-list_records-1792235854858.txt", prefix: "pc_x_", kind: "x" },
  ];
  let updated = 0, scriptsAdded = 0, pillarLinks = 0, hookLinks = 0;

  for (const s of sets) {
    const recs = JSON.parse(fs.readFileSync(DIR + s.file, "utf8")).records;
    for (const r of recs) {
      const f = r.fields;
      const id = s.prefix + r.id;
      const title = s.kind === "ig"
        ? val(f.Post) || val(f.Idea) || val(f["Content Idea"])
        : val(f["Content Idea"]) || (val(f.Tweet) || "").split("\n")[0].slice(0, 100) || null;
      const pillar = first(f.Pillar) ? "pil_" + first(f.Pillar) : null;
      const hook = first(f["Hook Database"]) ? "hook_" + first(f["Hook Database"]) : null;
      const res = await c.query(
        `UPDATE pieces SET
           title = CASE WHEN title IS NULL OR title IN ('(untitled)','(untitled post)','') THEN COALESCE($2, title) ELSE title END,
           angle = COALESCE($3, angle), who = COALESCE($4, who), pain = COALESCE($5, pain), why = COALESCE($6, why),
           archetype = COALESCE($7, archetype), notes_text = COALESCE($8, notes_text),
           pillar_id = COALESCE(pillar_id, $9), hook_id = COALESCE(hook_id, $10)
         WHERE id = $1`,
        [
          id, title,
          val(f["Angle "]) || val(f.Angle), val(f.Who), val(f.Pain), val(f.Why),
          val(f["Reel Archetype"]) || val(f["Carrousel Archetype"]),
          val(f.Notes),
          pillar && pillarIds.has(pillar) ? pillar : null,
          hook && hookIds.has(hook) ? hook : null,
        ]
      );
      updated += res.rowCount;
      if (pillar && pillarIds.has(pillar)) pillarLinks++;
      if (hook && hookIds.has(hook)) hookLinks++;

      const tweet = s.kind === "x" ? val(f.Tweet) : null;
      if (tweet) {
        const exists = await c.query(`SELECT 1 FROM scripts WHERE piece_id = $1 LIMIT 1`, [id]);
        if (exists.rowCount === 0) {
          await c.query(
            `INSERT INTO scripts (id, piece_id, body, version, created_at, on_screen_text) VALUES ($1,$2,$3,1,now(),'{}')
             ON CONFLICT (id) DO NOTHING`,
            ["sc_x_" + r.id, id, tweet]
          );
          scriptsAdded++;
        }
      }
    }
  }
  const untitled = await c.query(`SELECT count(*) FROM pieces WHERE title IS NULL OR title IN ('(untitled)','(untitled post)','')`);
  console.log({ updated, scriptsAdded, pillarLinks, hookLinks, stillUntitled: untitled.rows[0].count });
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
