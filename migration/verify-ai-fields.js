require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const n = await c.query(`SELECT entity, count(*) FROM ai_field_definitions GROUP BY entity ORDER BY entity`);
  console.table(n.rows);
  const keys = await c.query(`SELECT entity, key, model FROM ai_field_definitions ORDER BY entity, key`);
  console.log(keys.rows.map((r) => `${r.entity}.${r.key}(${r.model})`).join(", "));
  const p = await c.query(`SELECT key, prompt FROM ai_field_definitions WHERE key IN ('hook_generator','cta_generator')`);
  for (const r of p.rows) console.log(`\n--- ${r.key} ---\n${r.prompt}`);
  const bad = await c.query(`SELECT key FROM ai_field_definitions WHERE prompt ~ '\\{fld' OR prompt LIKE '%{{%{{%' AND false`);
  console.log("\nraw airtable refs left:", bad.rowCount);
  await c.end();
})();
