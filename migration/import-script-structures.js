require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");

(async () => {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS script_structures_lib (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      beats TEXT,
      template TEXT,
      best_for_formats TEXT[] DEFAULT '{}',
      uses_count INTEGER DEFAULT 0,
      active BOOLEAN DEFAULT true,
      airtable_id TEXT,
      created_at TIMESTAMP DEFAULT now()
    )
  `);

  const rows = JSON.parse(
    fs.readFileSync(__dirname + "/raw/helios_script_structures.json", "utf8")
  );

  let n = 0;
  for (const r of rows) {
    await client.query(
      `INSERT INTO script_structures_lib (id, name, category, beats, template, airtable_id)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO NOTHING`,
      ["ss_" + r.id, r.name, r.category, r.beats, r.template, r.id]
    );
    n++;
  }
  console.log(`Imported ${n} script structures.`);
  await client.end();
})();
