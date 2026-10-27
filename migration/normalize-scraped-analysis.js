const { connect } = require('./_db');

function text(value) { return typeof value === 'string' ? value.trim() : ''; }

async function main() {
  const db = await connect();
  const result = await db.query(`SELECT id, ai_analysis FROM scraped_posts WHERE ai_analyzed_at IS NOT NULL AND ai_analysis IS NOT NULL`);
  let changed = 0;
  for (const row of result.rows) {
    const current = row.ai_analysis || {};
    const nested = current.pillar || {};
    const normalized = {
      ...current,
      title: text(current.title) || text(nested.title),
      bigIdea: text(current.bigIdea) || text(nested.idea) || text(current.main_idea),
      angle: text(current.angle) || text(nested.angle) || text(current.reusable_angle),
      who: text(current.who) || text(current.audience) || text(nested.target),
      summary: text(current.summary) || text(current.specificExample) || text(current.main_idea),
      pillar: {
        title: text(nested.title) || text(current.title),
        idea: text(nested.idea) || text(current.bigIdea) || text(current.main_idea),
        angle: text(nested.angle) || text(current.angle) || text(current.reusable_angle),
        target: text(nested.target) || text(current.who) || text(current.audience),
      },
    };
    if (JSON.stringify(normalized) !== JSON.stringify(current)) {
      await db.query(`UPDATE scraped_posts SET ai_analysis = $1::jsonb, reusable_angle = COALESCE(NULLIF(reusable_angle, ''), $2) WHERE id = $3`, [JSON.stringify(normalized), normalized.angle, row.id]);
      changed++;
    }
  }
  console.log(JSON.stringify({ analyzed: result.rowCount, normalized: changed }));
  await db.end();
}

main().catch((error) => { console.error(error); process.exit(1); });
