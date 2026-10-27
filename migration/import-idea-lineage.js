// Importe les champs Airtable jamais migrés sur `ideas` : angle, hooks candidats, plateforme, priorité,
// format, niveau, source vidéo, lignage parent (waterfall), et lien créateur/scraped source.
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
const F = "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results/mcp-airtable-list_records-1792235795250.txt";

function val(x) {
  if (x == null) return null;
  if (typeof x === "string") return x.trim() || null;
  if (typeof x === "number") return String(x);
  if (Array.isArray(x)) return x.map(val).filter(Boolean).join(", ") || null;
  if (typeof x === "object") {
    if (x.state) return typeof x.value === "string" ? x.value : null; // champ IA Airtable
    if (x.name) return x.name;
  }
  return null;
}

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();

  await c.query(`
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS angle TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS hook_candidates TEXT[] DEFAULT '{}';
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS primary_platform TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS priority TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS format_hint TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS content_level TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS source_label TEXT;
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS source_competitor_id TEXT;
    CREATE INDEX IF NOT EXISTS idx_ideas_parent ON ideas(parent_idea_id);
  `);

  const comps = (await c.query(`SELECT id, name FROM competitors`)).rows;
  const ytScrapes = (await c.query(`SELECT id, title, competitor_id FROM scraped_posts WHERE platform='youtube'`)).rows;
  const norm = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ytByTitle = new Map(ytScrapes.map((s) => [norm(s.title), s]));

  const recs = JSON.parse(fs.readFileSync(F, "utf8")).records;
  const rows = recs.map((r) => {
    const f = r.fields;
    const hooks = ["Hook", "Hook 1", "Hook 2", "Hook 3"].map((k) => val(f[k])).filter(Boolean);
    const sourceLabel = val(f["Source Video"]) || val(f["Source"]);
    let competitorId = null;
    let scrapedId = null;
    if (sourceLabel && sourceLabel.includes(" — ")) {
      const [creator, ...rest] = sourceLabel.split(" — ");
      const comp = comps.find((x) => norm(x.name) === norm(creator));
      if (comp) competitorId = comp.id;
      const hit = ytByTitle.get(norm(rest.join(" — ")));
      if (hit) {
        scrapedId = hit.id;
        if (!competitorId && hit.competitor_id) competitorId = hit.competitor_id;
      }
    }
    const parentRec = val(f["Parent Idea Record ID"]);
    return [
      "idea_" + r.id,
      val(f["Angle"]),
      [...new Set(hooks)],
      val(f["Primary Platform"]),
      val(f["Priority"]),
      val(f["Format"]),
      val(f["Content Level"]),
      sourceLabel,
      competitorId,
      scrapedId,
      parentRec ? "idea_" + parentRec : null,
    ];
  });

  const chunk = 100;
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const vals = [];
    const ph = part.map((row, ri) => {
      vals.push(...row);
      const b = ri * 11;
      return `($${b + 1},$${b + 2},$${b + 3}::text[],$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11})`;
    });
    await c.query(
      `UPDATE ideas i SET
         angle = v.angle, hook_candidates = v.hooks, primary_platform = v.pp, priority = v.prio,
         format_hint = v.fmt, content_level = v.lvl, source_label = v.src,
         source_competitor_id = v.comp,
         source_scraped_id = COALESCE(i.source_scraped_id, v.scr),
         parent_idea_id = COALESCE(i.parent_idea_id, v.parent)
       FROM (VALUES ${ph.join(",")}) AS v(id, angle, hooks, pp, prio, fmt, lvl, src, comp, scr, parent)
       WHERE i.id = v.id`,
      vals
    );
    process.stdout.write(`  ${Math.min(i + chunk, rows.length)}/${rows.length}\r`);
  }

  const stats = await c.query(`
    SELECT
      count(*) FILTER (WHERE angle IS NOT NULL) angle,
      count(*) FILTER (WHERE cardinality(hook_candidates) > 0) hooks,
      count(*) FILTER (WHERE primary_platform IS NOT NULL) platform,
      count(*) FILTER (WHERE parent_idea_id IS NOT NULL) with_parent,
      count(*) FILTER (WHERE source_competitor_id IS NOT NULL) with_creator,
      count(*) FILTER (WHERE source_scraped_id IS NOT NULL) with_scraped,
      count(*) total
    FROM ideas`);
  const roots = await c.query(`SELECT count(DISTINCT parent_idea_id) FROM ideas WHERE parent_idea_id IS NOT NULL`);
  console.log("\n=== RESULT ===");
  console.table(stats.rows);
  console.log("distinct parent (root) ideas:", roots.rows[0].count);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
