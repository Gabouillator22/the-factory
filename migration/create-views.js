const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE OR REPLACE VIEW v_content_lineage AS
      SELECT p.id AS content_id, p.pillar_id, p.pillar_id AS root_pillar_id,
        COALESCE(p.source_scraped_id, pl.origin_scraped_id) AS source_scraped_id,
        sp.competitor_id, c.name AS competitor_name, p.production_week_id AS week_id,
        p.status::text AS status, p.platform[1]::text AS platform
      FROM pieces p
      LEFT JOIN pillars pl ON pl.id = p.pillar_id
      LEFT JOIN scraped_posts sp ON sp.id = COALESCE(p.source_scraped_id, pl.origin_scraped_id)
      LEFT JOIN competitors c ON c.id = sp.competitor_id`);

    await db.query(`DROP VIEW IF EXISTS v_pillar_stats`);
    await db.query(`CREATE VIEW v_pillar_stats AS
      SELECT pl.id AS pillar_id, 0::int AS children_count,
        count(p.id)::int AS content_count,
        count(p.id) FILTER (WHERE p.status::text NOT IN ('idea','backlog','posted','analyzed','recycled'))::int AS in_production_count,
        count(p.id) FILTER (WHERE p.status::text='posted')::int AS published_count,
        coalesce(sum(p.views) FILTER (WHERE p.status::text='posted'),0)::bigint AS total_views,
        pl.pillar_theme_id AS theme_id, NULL::text AS creator_id, 'pillar'::text AS level,
        coalesce((SELECT jsonb_object_agg(x.platform, x.n) FROM (SELECT unnest(p2.platform)::text AS platform, count(*)::int AS n FROM pieces p2 WHERE p2.pillar_id=pl.id GROUP BY 1) x),'{}'::jsonb) AS platform_counts,
        coalesce((SELECT jsonb_object_agg(x.format, x.n) FROM (SELECT p3.format::text AS format, count(*)::int AS n FROM pieces p3 WHERE p3.pillar_id=pl.id GROUP BY 1) x),'{}'::jsonb) AS format_counts
      FROM pillars pl LEFT JOIN pieces p ON p.pillar_id=pl.id AND p.deleted_at IS NULL
      WHERE pl.deleted_at IS NULL GROUP BY pl.id, pl.pillar_theme_id`);

    await db.query(`CREATE OR REPLACE VIEW v_competitor_stats AS
      WITH post_stats AS (SELECT competitor_id, count(*)::int posts, avg(views)::numeric avg_views,
        percentile_cont(.5) WITHIN GROUP (ORDER BY views) AS median_views, max(views)::int best_views,
        avg(likes)::numeric avg_likes, count(*) FILTER (WHERE ai_analyzed_at IS NOT NULL)::int analysed_posts
        FROM scraped_posts WHERE competitor_id IS NOT NULL GROUP BY competitor_id)
      SELECT c.id AS competitor_id, c.name AS competitor_name, coalesce(ps.posts,0) posts,
        ps.avg_views, ps.median_views, ps.best_views, ps.avg_likes, coalesce(ps.analysed_posts,0) analysed_posts,
        (SELECT count(*) FROM pillars pl JOIN scraped_posts sp2 ON sp2.id=pl.origin_scraped_id WHERE sp2.competitor_id=c.id)::int pillars_inspired,
        (SELECT count(*) FROM pieces p JOIN pillars pl ON pl.id=p.pillar_id JOIN scraped_posts sp2 ON sp2.id=pl.origin_scraped_id WHERE sp2.competitor_id=c.id)::int content_produced,
        (SELECT count(*) FROM pieces p JOIN pillars pl ON pl.id=p.pillar_id JOIN scraped_posts sp2 ON sp2.id=pl.origin_scraped_id WHERE sp2.competitor_id=c.id AND p.status::text='posted')::int content_published
      FROM competitors c LEFT JOIN post_stats ps ON ps.competitor_id=c.id`);

    await db.query(`CREATE OR REPLACE VIEW v_production_funnel AS
      SELECT platform, status, count(*)::int AS content_count FROM (
        SELECT unnest(platform)::text AS platform, status::text AS status FROM pieces WHERE deleted_at IS NULL
      ) x GROUP BY platform,status`);

    await db.query(`CREATE OR REPLACE VIEW v_data_health AS
      SELECT 'content_without_pillar'::text AS control, count(*)::bigint AS value, count(*)::bigint AS total, 0::numeric AS percentage FROM pieces WHERE pillar_id IS NULL AND idea_id IS NULL
      UNION ALL SELECT 'pillars_without_theme', count(*)::bigint, (SELECT count(*) FROM ideas), round(100.0*(1-count(*)::numeric/nullif((SELECT count(*) FROM ideas),0)),2) FROM ideas WHERE pillar_id IS NULL
      UNION ALL SELECT 'content_without_hook', count(*)::bigint, (SELECT count(*) FROM pieces), round(100.0*(1-count(*)::numeric/nullif((SELECT count(*) FROM pieces),0)),2) FROM pieces p WHERE NOT EXISTS (SELECT 1 FROM piece_hooks ph WHERE ph.piece_id=p.id) AND p.hook_id IS NULL
      UNION ALL SELECT 'content_without_cta', count(*)::bigint, (SELECT count(*) FROM pieces), round(100.0*(1-count(*)::numeric/nullif((SELECT count(*) FROM pieces),0)),2) FROM pieces WHERE cta_id IS NULL
      UNION ALL SELECT 'content_without_script', count(*)::bigint, (SELECT count(*) FROM pieces), round(100.0*(1-count(*)::numeric/nullif((SELECT count(*) FROM pieces),0)),2) FROM pieces p WHERE NOT EXISTS (SELECT 1 FROM scripts s WHERE s.piece_id=p.id)
      UNION ALL SELECT 'duplicate_competitor_names', count(*)::bigint, (SELECT count(*) FROM competitors), round(100.0*(1-count(*)::numeric/nullif((SELECT count(*) FROM competitors),0)),2) FROM (SELECT lower(trim(name)) FROM competitors GROUP BY lower(trim(name)) HAVING count(*)>1) d
      UNION ALL SELECT 'orphan_source_links', (SELECT count(*) FROM ideas i WHERE i.source_scraped_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM scraped_posts s WHERE s.id=i.source_scraped_id)) + (SELECT count(*) FROM pieces p WHERE p.source_scraped_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM scraped_posts s WHERE s.id=p.source_scraped_id)), 1, 0
      UNION ALL SELECT 'empty_posts_loop', CASE WHEN EXISTS (SELECT 1 FROM posts) THEN 0 ELSE 1 END, 1, CASE WHEN EXISTS (SELECT 1 FROM posts) THEN 100 ELSE 0 END
      UNION ALL SELECT 'empty_outcomes_loop', CASE WHEN EXISTS (SELECT 1 FROM piece_outcomes) THEN 0 ELSE 1 END, 1, CASE WHEN EXISTS (SELECT 1 FROM piece_outcomes) THEN 100 ELSE 0 END
      UNION ALL SELECT 'empty_goals_loop', CASE WHEN EXISTS (SELECT 1 FROM goals) THEN 0 ELSE 1 END, 1, CASE WHEN EXISTS (SELECT 1 FROM goals) THEN 100 ELSE 0 END
      UNION ALL SELECT 'empty_batches_loop', CASE WHEN EXISTS (SELECT 1 FROM batches) THEN 0 ELSE 1 END, 1, CASE WHEN EXISTS (SELECT 1 FROM batches) THEN 100 ELSE 0 END
      UNION ALL SELECT 'empty_assets_loop', CASE WHEN EXISTS (SELECT 1 FROM assets) THEN 0 ELSE 1 END, 1, CASE WHEN EXISTS (SELECT 1 FROM assets) THEN 100 ELSE 0 END`);

    await db.query(`CREATE OR REPLACE VIEW v_scraping_stats AS
      SELECT sp.platform::text AS platform,
        count(*)::int AS total_posts,
        count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM pillars i WHERE i.origin_scraped_id = sp.id AND i.deleted_at IS NULL
        ))::int AS transformed_posts,
        count(*) FILTER (WHERE sp.transcript_id IS NOT NULL)::int AS posts_with_transcript
      FROM scraped_posts sp
      GROUP BY sp.platform`);
    console.log('dashboard views ready');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
