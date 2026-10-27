require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();

  const q = async (label, sql) => {
    const r = await c.query(sql);
    console.log(`\n=== ${label} ===`);
    console.table(r.rows);
  };

  await q("Colonnes de pieces (liens vers autres entités)", `
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name='pieces' AND (
      column_name LIKE '%_id' OR column_name IN ('tags','platform','source_ref')
    ) ORDER BY column_name
  `);

  await q("Colonnes de ideas (liens)", `
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name='ideas' AND (column_name LIKE '%_id' OR column_name LIKE 'source%' OR column_name='tags')
    ORDER BY column_name
  `);

  await q("Colonnes de scraped_posts (liens)", `
    SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name='scraped_posts' AND (column_name LIKE '%_id' OR column_name LIKE 'ai_%')
    ORDER BY column_name
  `);

  await q("FK réelles entre tables", `
    SELECT
      tc.table_name AS from_table,
      kcu.column_name AS from_column,
      ccu.table_name AS to_table,
      ccu.column_name AS to_column
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_name IN ('pieces','ideas','scraped_posts','scripts','notes','content_links','agent_runs','slides')
    ORDER BY tc.table_name, kcu.column_name
  `);

  await q("Volumes actuels", `
    SELECT 'ideas' AS t, count(*) AS n FROM ideas
    UNION ALL SELECT 'pieces', count(*) FROM pieces
    UNION ALL SELECT 'scraped_posts', count(*) FROM scraped_posts
    UNION ALL SELECT 'competitors', count(*) FROM competitors
    UNION ALL SELECT 'hooks', count(*) FROM hooks
    UNION ALL SELECT 'ctas', count(*) FROM ctas
    UNION ALL SELECT 'script_structures_lib', count(*) FROM script_structures_lib
    UNION ALL SELECT 'scripts', count(*) FROM scripts
    UNION ALL SELECT 'pillars', count(*) FROM pillars
    ORDER BY t
  `);

  await q("Liens déjà peuplés (combien de pièces avec un hook/cta/structure/pillar/parent)", `
    SELECT
      count(*) FILTER (WHERE hook_id IS NOT NULL) AS pieces_with_hook,
      count(*) FILTER (WHERE cta_id IS NOT NULL) AS pieces_with_cta,
      count(*) FILTER (WHERE pillar_id IS NOT NULL) AS pieces_with_pillar,
      count(*) FILTER (WHERE parent_piece_id IS NOT NULL) AS pieces_with_parent,
      count(*) AS total
    FROM pieces
  `);

  await q("Liens idées → piliers / parent / sources scraped", `
    SELECT
      count(*) FILTER (WHERE pillar_id IS NOT NULL) AS ideas_with_pillar,
      count(*) FILTER (WHERE parent_idea_id IS NOT NULL) AS ideas_with_parent,
      count(*) FILTER (WHERE source_type='scraped') AS ideas_from_scraping,
      count(*) FILTER (WHERE source_type='ai') AS ideas_from_ai,
      count(*) AS total
    FROM ideas
  `);

  await q("Scraped posts par créateur (top 10)", `
    SELECT c.name AS creator, count(sp.id) AS n_posts, round(avg(sp.views))::int AS avg_views
    FROM scraped_posts sp
    LEFT JOIN competitors c ON c.id = sp.competitor_id
    GROUP BY c.name
    ORDER BY n_posts DESC LIMIT 10
  `);

  await c.end();
})();
