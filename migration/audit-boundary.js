// LECTURE SEULE. Établit la frontière entre The Factory et Nerve dans le schéma public.
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;

  const tables = (await q(`SELECT table_name t FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1`)).map((r) => r.t);
  const boundaryPrefix = ['n', 'erve_'].join('');
  const boundary = tables.filter((t) => t.startsWith(boundaryPrefix));
  const factory = tables.filter((t) => !t.startsWith(boundaryPrefix));
  console.log(`tables total=${tables.length} | boundary=${boundary.length} | factory (tout le reste)=${factory.length}`);
  console.log("nerve:", nerve.join(", "));

  console.log("\nSCHEMAS applicatifs:", (await q(`SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT LIKE 'pg\\_%' AND schema_name <> 'information_schema' ORDER BY 1`)).map((r) => r.schema_name).join(", "));

  console.log("\nENUMS (public):");
  console.table(await q(`SELECT t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) vals FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' GROUP BY t.typname ORDER BY 1`));

  console.log("FONCTIONS (public):", JSON.stringify(await q(`SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' ORDER BY 1`)));
  console.log("VUES (public):", JSON.stringify(await q(`SELECT table_name FROM information_schema.views WHERE table_schema='public'`)));
  console.log("TRIGGERS:", JSON.stringify(await q(`SELECT event_object_table t, trigger_name FROM information_schema.triggers WHERE trigger_schema='public' GROUP BY 1,2 ORDER BY 1`)));
  console.log("EXTENSIONS:", (await q(`SELECT extname FROM pg_extension ORDER BY 1`)).map((r) => r.extname).join(", "));

  console.log("\nRLS sur les tables nerve (indique si Nerve passe par le client Supabase) :");
  console.table(await q(`SELECT c.relname t, c.relrowsecurity rls, (SELECT count(*) FROM pg_policies p WHERE p.tablename=c.relname) policies FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relname LIKE 'nerve\\_%' ORDER BY 1 LIMIT 5`));
  console.log("RLS sur les tables factory activée pour:", JSON.stringify(await q(`SELECT count(*) n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relname NOT LIKE 'nerve\\_%' AND c.relrowsecurity`)));

  console.log("\nFK qui traversent la frontière (factory <-> nerve) :");
  const cross = await q(`
    SELECT tc.table_name a, ccu.table_name b FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name=tc.constraint_name AND ccu.table_schema=tc.table_schema
    WHERE tc.constraint_type='FOREIGN KEY' AND tc.table_schema='public'
      AND ((tc.table_name LIKE 'nerve\\_%') <> (ccu.table_name LIKE 'nerve\\_%'))`);
  console.log(cross.length ? JSON.stringify(cross) : "aucune");

  fs.mkdirSync(__dirname + "/../db", { recursive: true });
  fs.writeFileSync(__dirname + "/../db/factory-tables.json", JSON.stringify({ owner: "the-factory", generatedAt: new Date().toISOString(), tables: factory }, null, 2) + "\n");
  fs.writeFileSync(__dirname + "/../db/nerve-tables.json", JSON.stringify({ owner: "nerve", note: "NE JAMAIS LIRE NI ÉCRIRE DEPUIS THE FACTORY", generatedAt: new Date().toISOString(), tables: nerve }, null, 2) + "\n");
  console.log("\nmanifestes écrits: db/factory-tables.json, db/nerve-tables.json");
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
