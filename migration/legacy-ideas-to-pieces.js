const crypto = require('node:crypto');
const { connect } = require('./_db');

const platformOf = (idea) => {
  const text = `${idea.platform || ''} ${idea.primary_platform || ''} ${idea.format_hint || ''}`.toLowerCase();
  if (/instagram|\breel\b/.test(text)) return 'instagram';
  if (/youtube/.test(text)) return 'youtube';
  if (/linkedin/.test(text)) return 'linkedin';
  if (/tiktok/.test(text)) return 'tiktok';
  if (/\bx\b|twitter|tweet/.test(text)) return 'x';
  return null;
};
const formatOf = (idea, platform) => {
  const text = `${idea.format_hint || ''} ${idea.title || ''}`.toLowerCase();
  if (/carousel/.test(text)) return 'carousel_designed';
  if (/thread/.test(text)) return 'x_thread';
  if (/tweet|x post/.test(text)) return 'tweet';
  if (/youtube|long.form|long form/.test(text)) return 'youtube_long';
  if (/linkedin/.test(text)) return 'linkedin_post';
  if (/reel|short|tiktok/.test(text)) return 'short';
  if (platform === 'youtube') return 'youtube_long';
  if (platform === 'x') return 'tweet';
  if (platform === 'linkedin') return 'linkedin_post';
  return 'short';
};
const createdBy = (value) => value === 'agent' ? 'agent' : 'human';

(async () => {
  const db = await connect();
  const dryRun = !process.argv.includes('--confirm');
  try {
    const before = await db.query(`SELECT
      (SELECT count(*)::int FROM ideas) AS ideas,
      (SELECT count(*)::int FROM pieces) AS pieces,
      (SELECT count(*)::int FROM pillars) AS pillars,
      (SELECT count(*)::int FROM ideas i WHERE EXISTS (SELECT 1 FROM pieces p WHERE p.idea_id = i.id)) AS core_ideas`);
    const rows = await db.query(`SELECT i.*,
      EXISTS (SELECT 1 FROM pieces p WHERE p.idea_id = i.id) AS has_pieces,
      (SELECT count(*)::int FROM pieces p WHERE p.idea_id = i.id) AS piece_count
      FROM ideas i WHERE i.deleted_at IS NULL ORDER BY i.created_at ASC`);
    const core = rows.rows.filter((row) => row.has_pieces);
    const legacy = rows.rows.filter((row) => !row.has_pieces && !row.legacy_idea_id);
    console.log(JSON.stringify({ mode: dryRun ? 'dry-run' : 'confirm', before: before.rows[0], ideas_with_pieces: core.length, ideas_to_convert: legacy.length }, null, 2));
    if (dryRun) return;
    await db.query('BEGIN');
    for (const idea of core) {
      const existing = await db.query('SELECT id FROM pillars WHERE title = $1 AND deleted_at IS NULL LIMIT 1', [idea.title]);
      const pillarId = existing.rowCount ? existing.rows[0].id : `pil_${crypto.randomUUID()}`;
      if (!existing.rowCount) await db.query(`INSERT INTO pillars (id,title,belief_statement,angle,icp_segment,origin_type,origin_scraped_id,tags,proof_sources,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'{}','{}',now(),now())`, [pillarId, idea.title, idea.core_belief || idea.strong_idea || idea.raw_text, idea.angle, [idea.who, idea.pain].filter(Boolean).join(' — ') || null, idea.source_scraped_id ? 'scraped' : 'manual', idea.source_scraped_id || null]);
      await db.query('UPDATE pieces SET pillar_id = $1 WHERE idea_id = $2 AND pillar_id IS NULL', [pillarId, idea.id]);
    }
    for (let start = 0; start < legacy.length; start += 150) {
      const batch = legacy.slice(start, start + 150); const values = []; const params = [];
      for (const idea of batch) {
        const platform = platformOf(idea); const format = formatOf(idea, platform); const offset = params.length;
        params.push(`pc_legacy_${crypto.randomUUID()}`, idea.title, format, platform ? [platform] : [], [idea.raw_text, ...(idea.hook_candidates || [])].filter(Boolean).join('\n\n') || null, idea.angle, idea.who, idea.pain, idea.why, idea.funnel, idea.source_scraped_id, idea.waterfall_run_id, createdBy(idea.created_by), idea.score, idea.id);
        values.push(`($${offset + 1},$${offset + 2},$${offset + 3},$${offset + 4}::"Platform"[],'idea',$${offset + 5},$${offset + 6},$${offset + 7},$${offset + 8},$${offset + 9},$${offset + 10},$${offset + 11},$${offset + 12},$${offset + 13},$${offset + 14},$${offset + 15},'{}',now(),now())`);
      }
      await db.query(`INSERT INTO pieces (id,title,format,platform,status,notes_text,angle,who,pain,why,funnel,source_scraped_id,waterfall_run_id,created_by,quality_score,legacy_idea_id,tags,created_at,updated_at) VALUES ${values.join(',')} ON CONFLICT DO NOTHING`, params);
      console.log(`Migrated legacy pieces ${Math.min(start + batch.length, legacy.length)}/${legacy.length}`);
    }
    await db.query('COMMIT');
    const after = await db.query(`SELECT (SELECT count(*)::int FROM ideas) AS ideas,(SELECT count(*)::int FROM pieces) AS pieces,(SELECT count(*)::int FROM pillars) AS pillars,(SELECT count(*)::int FROM pieces WHERE legacy_idea_id IS NOT NULL) AS migrated_pieces`);
    console.log(JSON.stringify({ after: after.rows[0] }, null, 2));
  } catch (error) { await db.query('ROLLBACK').catch(() => {}); throw error; } finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
