// Génère db/create-factory-role.sql (NE L'EXÉCUTE PAS). Le fichier est à relire et à lancer par Gabriel dans le SQL editor Supabase.
require("dotenv").config();
const fs = require("fs");
const { Client } = require("pg");
(async () => {
  const manifest = JSON.parse(fs.readFileSync(__dirname + "/../db/factory-tables.json", "utf8")).tables;
  if (manifest.some((t) => t.startsWith("nerve_"))) throw new Error("le manifeste Factory contient une table nerve_*");
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const enums = (await c.query(`SELECT t.typname FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' GROUP BY t.typname ORDER BY 1`)).rows.map((r) => r.typname);
  await c.end();

  const sql = `-- ============================================================================
-- Rôle dédié à THE FACTORY. À RELIRE puis à EXÉCUTER PAR GABRIEL dans le SQL editor Supabase.
-- Codex ne doit PAS exécuter ce fichier.
--
-- Effet : Factory se connecte avec \`factory_app\`, qui possède ses ${manifest.length} tables et ${enums.length} types,
-- et n'a AUCUN droit sur les tables nerve_*. Toute requête de Factory vers Nerve échoue avec
-- "permission denied", même si le code a un bug.
-- Aucune instruction de ce script ne vise une table nerve_* : il change seulement le propriétaire
-- des objets Factory listés ci-dessous (seule la requête de vérification en bas nomme nerve_tasks,
-- et elle doit ÉCHOUER). Vérifié avant génération : aucune colonne nerve_* n'utilise un type Factory.
-- ============================================================================

-- 1. Remplace le mot de passe (long, aléatoire), puis garde-le pour .env.local
CREATE ROLE factory_app LOGIN PASSWORD 'REMPLACER_PAR_UN_MOT_DE_PASSE_LONG';

-- 2. Permet à l'utilisateur postgres de continuer à administrer les objets Factory (dashboard, SQL editor)
GRANT factory_app TO postgres;

-- 3. Accès au schéma, et droit de créer ses propres tables/vues (pas d'accès aux objets existants des autres)
GRANT USAGE, CREATE ON SCHEMA public TO factory_app;
GRANT USAGE ON SCHEMA extensions TO factory_app;   -- pour pg_trgm (similarity())

-- 4. Propriété des types Factory
${enums.map((e) => `ALTER TYPE public."${e}" OWNER TO factory_app;`).join("\n")}

-- 5. Propriété des tables Factory (liste = db/factory-tables.json)
${manifest.map((t) => `ALTER TABLE public."${t}" OWNER TO factory_app;`).join("\n")}

-- 6. Limite de connexions pour ne pas écraser Nerve sur le pooler partagé
ALTER ROLE factory_app CONNECTION LIMIT 8;

-- ============================================================================
-- VÉRIFICATIONS (à lancer connecté en tant que factory_app, via le pooler : utilisateur factory_app.<project-ref>)
--   SELECT count(*) FROM pieces;        -- doit marcher
--   SELECT count(*) FROM nerve_tasks;   -- doit échouer : permission denied for table nerve_tasks
--                                       -- (si ça réussit, la protection n'est PAS en place : ne passe pas Factory sur ce rôle)
-- Puis remplace DATABASE_URL / DIRECT_URL dans .env et .env.local par les identifiants factory_app.
--
-- ANNULER (si besoin) : remets les propriétaires à postgres puis supprime le rôle :
--   ALTER TABLE ... OWNER TO postgres;  (même liste)  puis  DROP ROLE factory_app;
-- ============================================================================
`;
  fs.writeFileSync(__dirname + "/../db/create-factory-role.sql", sql);
  console.log(`écrit db/create-factory-role.sql : ${manifest.length} tables, ${enums.length} types`);
  console.log("occurrences de 'nerve_' hors commentaires:", (sql.match(/^[^-].*nerve_/gm) || []).length);
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
