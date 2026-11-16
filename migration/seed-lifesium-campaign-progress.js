// Additive seed for measurable Life OS campaign objectives; preserves user progress/status.
const { connect } = require('./_db');
const data = require('./data/lifesium-campaign-progress.json');
const id = (prefix, key) => `${prefix}_${key}`;
(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS image_url TEXT');
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS location JSONB');
    for (const t of data.templates) {
      await db.query(`INSERT INTO life_challenge_templates (id,key,title_seed,description,cast_key,domain,discomfort,proof,verification,xp,points,window_hours,conditions,active)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,true)
        ON CONFLICT (key) DO UPDATE SET title_seed=EXCLUDED.title_seed,description=EXCLUDED.description,cast_key=EXCLUDED.cast_key,domain=EXCLUDED.domain,discomfort=EXCLUDED.discomfort,proof=EXCLUDED.proof,verification=EXCLUDED.verification,xp=EXCLUDED.xp,points=EXCLUDED.points,window_hours=EXCLUDED.window_hours,conditions=life_challenge_templates.conditions || EXCLUDED.conditions,active=true`,
        [id('progress',t.key),t.key,t.title_seed,t.description,t.cast_key,t.domain,t.discomfort,t.proof,t.verification,t.xp,t.points,t.window_hours,JSON.stringify({min_level:1,image_url:t.image_url,map_type:t.map_type || null})]);
    }
    const character = await db.query('SELECT level FROM life_character WHERE id=$1',['main']);
    const level = Number(character.rows[0]?.level || 1);
    const current = level >= 75 ? 7 : level >= 50 ? 6 : level >= 35 ? 5 : level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1;
    for (const m of data.story_missions) {
      await db.query(`INSERT INTO life_story_missions (id,key,chapter,title_seed,giver_key,domain,proof,xp,points,description,completes_when,status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
        ON CONFLICT (key) DO UPDATE SET chapter=EXCLUDED.chapter,title_seed=EXCLUDED.title_seed,giver_key=EXCLUDED.giver_key,domain=EXCLUDED.domain,proof=EXCLUDED.proof,xp=EXCLUDED.xp,points=EXCLUDED.points,description=EXCLUDED.description,completes_when=EXCLUDED.completes_when,status=CASE WHEN life_story_missions.status='completed' THEN 'completed' ELSE life_story_missions.status END`,
        [id('campaign',m.key),m.key,m.chapter,m.title_seed,m.giver_key,m.domain,m.proof,m.xp,m.points,m.description,JSON.stringify(m.completes_when),m.chapter<=current?'available':'locked']);
    }
    console.log(`Campaign progress ready: ${data.templates.length} activity templates, ${data.story_missions.length} measurable story objectives.`);
  } finally { await db.end(); }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
