// Rapatrie l'analyse IA déjà calculée par Airtable sur les posts Instagram scrapés
// (Main Idea, Detailed Idea, WHO, PAIN, WHY, Hook Pattern, Reel Hook, CTA exact).
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
const F = "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results/mcp-airtable-list_records-1792235794138.txt";
const gen = (x) => (x && typeof x === "object" && x.state === "generated" && typeof x.value === "string" ? x.value.trim() || null : typeof x === "string" ? x.trim() || null : null);

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS main_idea TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS detailed_idea TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS who TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS pain TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS why TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS hook_pattern TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS reel_hook TEXT;
    ALTER TABLE scraped_posts ADD COLUMN IF NOT EXISTS cta_exact TEXT;
  `);
  const recs = JSON.parse(fs.readFileSync(F, "utf8")).records;
  const rows = recs
    .map((r) => {
      const f = r.fields;
      return ["scr_ig_" + r.id, gen(f["Main Idea"]), gen(f["Detailed Idea"]), gen(f.WHO), gen(f.PAIN), gen(f.WHY), gen(f["Hook Pattern"]), gen(f["Reel Hook"]), gen(f["CTA (exact)"])];
    })
    .filter((row) => row.slice(1).some(Boolean));

  for (let i = 0; i < rows.length; i += 100) {
    const part = rows.slice(i, i + 100);
    const vals = [];
    const ph = part.map((row, ri) => { vals.push(...row); return "(" + row.map((_, ci) => `$${ri * 9 + ci + 1}`).join(",") + ")"; });
    await c.query(
      `UPDATE scraped_posts t SET main_idea=v.mi, detailed_idea=v.di, who=v.who, pain=v.pain, why=v.why,
         hook_pattern=v.hp, reel_hook=v.rh, cta_exact=v.cta,
         ai_analyzed_at = COALESCE(t.ai_analyzed_at, now())
       FROM (VALUES ${ph.join(",")}) AS v(id, mi, di, who, pain, why, hp, rh, cta) WHERE t.id = v.id`,
      vals
    );
  }
  const s = await c.query(`SELECT count(main_idea) main_idea, count(detailed_idea) detailed, count(who) who, count(pain) pain, count(why) why, count(hook_pattern) hook_pattern, count(cta_exact) cta FROM scraped_posts`);
  console.table(s.rows);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
