require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const cov = await c.query(`
    SELECT platform, count(*) total,
      count(views) views, count(likes) likes, count(comments) comments,
      count(published_at) published_at, count(summary) summary, count(transcript_id) transcript
    FROM scraped_posts GROUP BY platform`);
  console.log("Coverage par plateforme"); console.table(cov.rows);
  const per = await c.query(`
    SELECT c.name, sp.platform, count(*) posts, round(avg(sp.views))::int avg_views,
      max(sp.views) best_views, min(sp.published_at)::date first_post, max(sp.published_at)::date last_post,
      (SELECT count(*) FROM ideas i WHERE i.source_competitor_id = c.id) ideas_inspired
    FROM competitors c JOIN scraped_posts sp ON sp.competitor_id = c.id
    GROUP BY c.id, c.name, sp.platform ORDER BY posts DESC`);
  console.log("Par créateur"); console.table(per.rows);
  await c.end();
})();
