const { connect } = require('./_db');

const missions = [
  ['campaign-iron-discipline','Iron Discipline','main','Complete and log 30 strength sessions. Build the total at a sustainable pace; every verified workout remains banked.','trainer','gym','30 verified strength sessions','/lifesium/missions/gym-curl.jpg',600,300,null],
  ['campaign-island-explorer','Island Explorer','side','Visit 15 distinct Phuket locations. Save each place on the map and attach a check-in or photo.','healer','exploration','15 distinct map check-ins','/lifesium/missions/phuket-old-town.jpg',450,225,JSON.stringify({lat:7.8804,lng:98.3923,label:'Phuket Old Town'})],
  ['campaign-operator','The Operator','main','Complete 100 focused deep-work blocks. A block counts when a deliverable or a concrete project checkpoint is recorded.','operator','business','100 completed focus blocks','/lifesium/missions/focused-work.jpg',900,450,null],
  ['campaign-pool-shark','Pool Shark','side','Win 25 billiards games and record each result. Use the pool hall as a low-stakes precision practice loop.','strategist','mastery','25 recorded game wins','/lifesium/missions/phuket-pool-hall.jpg',400,200,JSON.stringify({lat:7.845,lng:98.337,label:'Choose a billiards venue'})],
  ['campaign-first-1k','First €1K','main','Collect and record your first €1,000 in business revenue. Track paid invoices, not proposals or projected pipeline.','operator','money','€1,000 in paid invoices','/lifesium/missions/focused-work.jpg',1000,500,null],
  ['campaign-cold-blooded','Cold Blooded','side','Complete 20 cold-plunge sessions only when it is safe and appropriate. Log the session; skip it when health or conditions say no.','healer','recovery','20 safely logged cold-plunge sessions','/lifesium/missions/phuket-cold-plunge.jpg',400,200,JSON.stringify({lat:7.7803,lng:98.3225,label:'Choose a recovery venue'})],
  ['campaign-road-warrior','Road Warrior','side','Complete 25 recorded bike trips. Log the ride and route; safe riding takes priority over a streak or reward.','goggins','cardio','25 recorded bike trips','/lifesium/missions/phuket-bike-route.jpg',500,250,JSON.stringify({lat:7.7783,lng:98.3042,label:'Nai Harn coastal loop'})],
  ['campaign-clean-month','Clean Month','main','Meet the daily standards you choose for 30 days. Planned recovery days count; a missed day never erases previous progress.','jocko','discipline','30 days meeting chosen daily standards','/lifesium/missions/phuket-day-night.jpg',700,350,null],
  ['campaign-signed','Signed','main','Land and collect the first paid client invoice. Record the client and payment in Business OS to close the chapter.','operator','business','One paid client invoice','/lifesium/missions/coffee-conversation.jpg',1000,500,null],
];
const mapMetadata = {
  'campaign-iron-discipline': ['gym', 'chalong'], 'campaign-island-explorer': ['viewpoint', 'phuket_town'],
  'campaign-operator': ['coworking', 'chalong'], 'campaign-pool-shark': ['pool', 'chalong'],
  'campaign-first-1k': ['coworking', 'chalong'], 'campaign-cold-blooded': ['pool', 'rawai'],
  'campaign-road-warrior': ['viewpoint', 'nai_harn'], 'campaign-clean-month': ['home', 'chalong'],
  'campaign-signed': ['client', 'chalong'],
};

(async () => {
  const db = await connect();
  try {
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS image_url TEXT');
    await db.query('ALTER TABLE life_missions ADD COLUMN IF NOT EXISTS location JSONB');
    let count = 0;
    for (const row of missions) {
      const result = await db.query(`INSERT INTO life_missions (id,title,brief,giver_key,type,domain,source,proof,xp_reward,points_reward,status,image_url,location)
        VALUES ($1,$2,$3,$4,$5,$6,'campaign',$7,$8,$9,'proposed',$10,$11::jsonb)
        ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,brief=EXCLUDED.brief,giver_key=EXCLUDED.giver_key,type=EXCLUDED.type,domain=EXCLUDED.domain,proof=EXCLUDED.proof,xp_reward=EXCLUDED.xp_reward,points_reward=EXCLUDED.points_reward,image_url=EXCLUDED.image_url,location=EXCLUDED.location,status=life_missions.status`,
        [row[0],row[1],row[3],row[4],row[2],row[5],row[6],row[8],row[9],row[7],row[10]]);
      count += result.rowCount || 0;
      const [mapType, regionKey] = mapMetadata[row[0]];
      await db.query('UPDATE life_missions SET map_type=$2,region_key=$3 WHERE id=$1', [row[0], mapType, regionKey]);
    }
    console.log(`Lifesium campaign missions ready: ${count} rows; 9 idempotent missions.`);
  } finally { await db.end(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
