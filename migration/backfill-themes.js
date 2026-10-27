require('dotenv').config();
const { connect } = require('./_db');

const MODEL = process.env.ANTHROPIC_HAIKU_MODEL || 'claude-3-5-haiku-latest';
async function classify(items, themes) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is required for theme backfill');
  const response = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: MODEL, max_tokens: 1800, temperature: 0, system: 'Classify each item into exactly one supplied theme. Return JSON only: [{id,themeId,confidence}] where confidence is 0..1.', messages: [{ role: 'user', content: JSON.stringify({ themes, items }) }] }) });
  if (!response.ok) throw new Error(`Anthropic ${response.status}`);
  const body = await response.json();
  return JSON.parse(String(body.content?.[0]?.text || '').replace(/```json|```/g, '').trim());
}

async function main() {
  const db = await connect();
  try {
    const themes = (await db.query(`SELECT id,title FROM pillars ORDER BY id LIMIT 6`)).rows;
    if (themes.length !== 6) throw new Error(`Expected 6 themes in pillars, found ${themes.length}`);
    const confirm = process.argv.includes('--confirm');
    const limit = confirm ? Number(process.env.THEME_BACKFILL_LIMIT || 2000) : 20;
    const ideas = (await db.query(`SELECT id,title,angle,who,pain FROM ideas WHERE pillar_id IS NULL ORDER BY created_at,id LIMIT $1`, [limit])).rows;
    if (!ideas.length) return console.log('No unclassified pillars remain.');
    const preview = ideas.slice(0, 20);
    const results = [];
    for (let i = 0; i < ideas.length; i += 25) results.push(...await classify(ideas.slice(i, i + 25), themes));
    const byId = new Map(results.map((item) => [item.id, item]));
    for (const idea of preview) { const choice = byId.get(idea.id); console.log(`${idea.title} -> ${themes.find((t) => t.id === choice?.themeId)?.title || 'UNRESOLVED'} (${choice?.confidence ?? 0})`); }
    if (!confirm) return console.log('\nPreview only. Re-run with --confirm to write classifications.');
    for (const idea of ideas) {
      const choice = byId.get(idea.id); if (!choice || !themes.some((theme) => theme.id === choice.themeId)) continue;
      await db.query(`UPDATE ideas SET pillar_id=$1, score_breakdown=COALESCE(score_breakdown,'{}'::jsonb) || $2::jsonb WHERE id=$3`, [choice.themeId, JSON.stringify({ theme: { id: choice.themeId, confidence: Number(choice.confidence) || 0, model: MODEL } }), idea.id]);
    }
    console.log(JSON.stringify({ classified: results.length }));
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
