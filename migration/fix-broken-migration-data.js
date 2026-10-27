// Corrige deux bugs de la migration du 17/10 (version rapide — un seul batch UPDATE au lieu de 849 round-trips séquentiels) :
// 1. ideas.core_belief/strong_idea/suggested_destiny = "[object Object]" -> déjà corrigé (nullifiés), ce script le revérifie
// 2. scraped_posts (instagram) title/summary = "[object Object]" + competitor_id jamais rempli
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");

const TR = (f) =>
  "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results/" + f;

function firstLine(text, max) {
  if (!text) return null;
  const line = String(text).split("\n")[0].trim();
  return line.length > max ? line.slice(0, max - 1) + "…" : line;
}

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  console.log("Connected.");

  const knownCompetitors = JSON.parse(
    fs.readFileSync(__dirname + "/raw/helios_competitors.json", "utf8")
  ).map((c) => "comp_" + c.id);
  const knownSet = new Set(knownCompetitors);

  const ig = JSON.parse(fs.readFileSync(TR("mcp-airtable-list_records-1792235794138.txt"), "utf8")).records;
  console.log("IG records to process:", ig.length);

  const rows = ig.map((r) => {
    const f = r.fields;
    const id = "scr_ig_" + r.id;
    const title =
      firstLine(f.Post, 100) ||
      firstLine(f.Caption, 100) ||
      (f["Instagram Handle"] ? `Post @${f["Instagram Handle"]}` : "(sans titre)");
    const summary = f.Caption || null;
    const creatorRecId = Array.isArray(f.Creator) ? f.Creator[0] : null;
    let competitorId = creatorRecId ? "comp_" + creatorRecId : null;
    if (competitorId && !knownSet.has(competitorId)) competitorId = null;
    return [id, title, summary, competitorId];
  });

  // Un seul UPDATE batché via VALUES + FROM, bien plus rapide que 849 round-trips
  const chunkSize = 150;
  let updated = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const values = [];
    const placeholders = chunk.map((row, ri) => {
      const base = ri * 4;
      values.push(...row);
      return `($${base + 1},$${base + 2},$${base + 3},$${base + 4})`;
    });
    const sql = `
      UPDATE scraped_posts sp
      SET title = v.title, summary = v.summary, competitor_id = v.competitor_id
      FROM (VALUES ${placeholders.join(",")}) AS v(id, title, summary, competitor_id)
      WHERE sp.id = v.id
    `;
    await client.query(sql, values);
    updated += chunk.length;
    console.log(`  ...${updated}/${rows.length}`);
  }

  const linkedCount = await client.query(
    `SELECT count(*) FROM scraped_posts WHERE competitor_id IS NOT NULL`
  );
  const brokenCount = await client.query(
    `SELECT count(*) FROM scraped_posts WHERE title = '[object Object]' OR summary = '[object Object]'`
  );
  const ideasBroken = await client.query(
    `SELECT count(*) FROM ideas WHERE core_belief = '[object Object]' OR strong_idea = '[object Object]' OR suggested_destiny = '[object Object]'`
  );

  console.log("=== RESULTAT ===");
  console.log("scraped_posts liés à un competitor:", linkedCount.rows[0].count);
  console.log("scraped_posts encore cassés (devrait être 0):", brokenCount.rows[0].count);
  console.log("ideas encore cassées (devrait être 0):", ideasBroken.rows[0].count);

  await client.end();
}

main().catch((e) => {
  console.error("ERREUR:", e.message);
  process.exit(1);
});
