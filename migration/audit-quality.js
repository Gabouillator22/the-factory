require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const show = async (label, sql) => { console.log(`\n${label}`); console.table((await c.query(sql)).rows); };
  await show("Créateurs (doublons / vides)", `
    SELECT c.id, c.name, c.handle, (SELECT string_agg(DISTINCT platform::text, ',') FROM scraped_posts s WHERE s.competitor_id=c.id) platforms,
           (SELECT count(*) FROM scraped_posts s WHERE s.competitor_id=c.id) posts FROM competitors c ORDER BY lower(c.name)`);
  await show("Hooks : qualité des champs", `
    SELECT count(*) total, count(type) with_type, count(*) FILTER (WHERE cardinality(tags)>0) with_tags,
           count(source) with_source, count(source_ref) with_source_ref, count(performance_score) with_perf FROM hooks`);
  await show("Hooks : répartition par type (top)", `SELECT coalesce(type,'(none)') type, count(*) n FROM hooks GROUP BY 1 ORDER BY 2 DESC LIMIT 12`);
  await show("Pièces : statut x plateforme", `SELECT status, platform::text, count(*) n FROM pieces GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20`);
  await show("Pillars : statut", `SELECT status, count(*) n FROM ideas GROUP BY 1`);
  await show("Pièces : champs clés renseignés", `
    SELECT count(*) total, count(hook_text) hook_text, count(cta_text) cta_text, count(angle) angle, count(who) who,
           count(planned_publish_at) planned, count(published_at) published, count(video_url) video, count(duration_sec) duration FROM pieces`);
  await show("Statut des pièces enregistre-t-il l historique ?", `SELECT (SELECT count(*) FROM piece_status_events) events`);
  await show("Pillars : source_type", `SELECT source_type::text, count(*) n FROM ideas GROUP BY 1 ORDER BY 2 DESC`);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
