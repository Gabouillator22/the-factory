// Give every seeded activity template an authored mission visual without replacing its rules.
const { connect } = require('./_db');
const content = require('./data/lifesium-content.json');
const byPlace = {
  gym: '/lifesium/missions/gym-curl.jpg', muay_thai: '/lifesium/missions/gym-interior.jpg', pool: '/lifesium/missions/phuket-pool-hall.jpg',
  coworking: '/lifesium/missions/focused-work.jpg', coffee: '/lifesium/missions/wecafe.jpg', beach: '/lifesium/missions/nai-harn-bay.jpg',
  restaurant: '/lifesium/missions/pad-thai.jpg', market: '/lifesium/missions/grocery.jpg', viewpoint: '/lifesium/missions/phuket-bike-route.jpg',
  office: '/lifesium/missions/focused-work.jpg', client: '/lifesium/missions/coffee-conversation.jpg', home: '/lifesium/missions/meal-prep.jpg', random: '/lifesium/missions/phuket-old-town.jpg',
};
(async () => {
  const db = await connect();
  try {
    let updated = 0;
    for (const template of content.challenge_templates || []) {
      const mapType = template.conditions?.map_type;
      const image = byPlace[mapType] || byPlace[template.domain] || byPlace.random;
      const result = await db.query(`UPDATE life_challenge_templates SET conditions = COALESCE(conditions,'{}'::jsonb) || jsonb_build_object('image_url',$2::text,'map_type',COALESCE(conditions->>'map_type',$3::text)) WHERE key=$1`, [template.key, image, mapType || null]);
      updated += result.rowCount || 0;
    }
    const allTemplates = await db.query('SELECT key,domain,conditions FROM life_challenge_templates WHERE active=true');
    for (const template of allTemplates.rows) {
      const conditions = template.conditions && typeof template.conditions === 'object' ? template.conditions : {};
      if (conditions.image_url) continue;
      const image = byPlace[conditions.map_type] || byPlace[template.domain] || byPlace.random;
      const result = await db.query(`UPDATE life_challenge_templates SET conditions=COALESCE(conditions,'{}'::jsonb)||jsonb_build_object('image_url',$2::text) WHERE key=$1`, [template.key,image]);
      updated += result.rowCount || 0;
    }
    const missions = await db.query('SELECT id,domain,map_type FROM life_missions WHERE image_url IS NULL');
    for (const mission of missions.rows) {
      const image = byPlace[mission.map_type] || byPlace[mission.domain] || byPlace.random;
      await db.query('UPDATE life_missions SET image_url=$2 WHERE id=$1 AND image_url IS NULL', [mission.id, image]);
    }
    console.log(`Mission visuals assigned to ${updated} activity templates and ${missions.rowCount || 0} existing missions.`);
  } finally { await db.end(); }
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
