// Import des champs IA Airtable (Helios) dans ai_field_definitions.
// Les prompts sont lus depuis raw/helios_ai_fields.json, placeholders Airtable renommés en variables app.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const RAW = JSON.parse(fs.readFileSync(path.join(__dirname, "raw", "helios_ai_fields.json"), "utf8"));

// table Airtable, champ Airtable, entity, key, model
const MAP = [
  ["Ideas Inbox", "Core Belief", "idea", "core_belief", "haiku"],
  ["Ideas Inbox", "Suggested Destiny", "idea", "suggested_destiny", "haiku"],
  ["Ideas Inbox", "Strong Idea", "idea", "strong_idea", "sonnet"],
  ["Instagram", "Hook Generator IA", "piece", "hook_generator", "sonnet"],
  ["Instagram", "CTA Generator", "piece", "cta_generator", "sonnet"],
  ["Instagram", "Content Summary", "piece", "content_summary", "haiku"],
  ["Instagram Scraping", "Hook Pattern", "scraped_post", "hook_pattern", "haiku"],
  ["Instagram Scraping", "Detailed Idea", "scraped_post", "detailed_idea", "haiku"],
  ["Instagram Scraping", "Reel Hook", "scraped_post", "reel_hook", "haiku"],
  ["Instagram Scraping", "CTA (exact)", "scraped_post", "cta_exact", "haiku"],
  ["Instagram Scraping", "Main Idea", "scraped_post", "main_idea", "haiku"],
  ["Instagram Scraping", "WHO", "scraped_post", "who", "haiku"],
  ["Instagram Scraping", "PAIN", "scraped_post", "pain", "haiku"],
  ["Instagram Scraping", "WHY", "scraped_post", "why", "haiku"],
];

// placeholder Airtable -> variable app
const VARS = {
  "Angle": "angle",
  "Core Belief": "core_belief",
  "Destiny": "suggested_destiny",
  "Suggested Destiny": "suggested_destiny",
  "Notes": "notes_text",
  "Reel Archetype": "archetype",
  "Hook Database": "hooks_linked",
  "Caption": "summary",
  "Comments": "comments",
  "Likes": "likes",
  "Transcript": "transcript",
  "WHO": "who",
  "PAIN": "pain",
  "WHY": "why",
  "Detailed Idea": "detailed_idea",
};

const unmapped = new Set();

// Le JSON source contient parfois des espaces insécables (U+00A0) : on normalise pour matcher et labelliser.
const norm = (s) => s.replace(/\s/g, " ");

const SEED = MAP.map(([table, field, entity, key, model]) => {
  const src = RAW.find((r) => norm(r.table) === table && norm(r.field) === field);
  if (!src) throw new Error(`Champ introuvable dans le JSON : ${table} / ${field}`);
  const prompt = src.prompt.replace(/\{\{([^}]+)\}\}/g, (m, name) => {
    const v = VARS[name.trim()];
    if (!v) {
      unmapped.add(m);
      return m;
    }
    return `{{${v}}}`;
  });
  return { entity, key, label: norm(field), prompt, model };
});

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();

  for (const { entity, key, label, prompt, model } of SEED) {
    await c.query(
      `INSERT INTO ai_field_definitions (id, entity, key, label, output_type, options, prompt, model, active)
       VALUES ($1,$2,$3,$4,'text','{}',$5,$6,true) ON CONFLICT (entity, key) DO NOTHING`,
      [`aif_${entity}_${key}`, entity, key, label, prompt, model]
    );
  }

  const n = await c.query(`SELECT entity, count(*) FROM ai_field_definitions GROUP BY entity ORDER BY entity`);
  console.table(n.rows);
  if (unmapped.size) console.log("Placeholders non mappés :", [...unmapped].join(", "));
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
