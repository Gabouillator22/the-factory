const { connect } = require('./_db');
const companions = [
  ['operator','Hormozi','The Business Operator','companion','business','Alex Hormozi — public frameworks only','Direct, quantified, action-first.'],
  ['goggins','Goggins','The Discipline Coach','companion','discipline','David Goggins — public frameworks only','Demanding, repetitive, accountable.'],
  ['lav','Greg Lav','The Performance Coach','companion','gym','Greg Lav — public frameworks only','Calm, precise, visual standards.'],
  ['creator','The Creator','Content & Audience','companion','content',null,'Energetic, audience-aware, hook-focused.'],
  ['healer','The Healer','Stress & Recovery','companion','health',null,'Slow, grounded, recovery-first.'],
  ['naval','Naval','The Investor Mind','companion','money','Naval Ravikant — public frameworks only','Calm, long-term, leverage-minded.'],
  ['jocko','Jocko','The Leader','companion','discipline','Jocko Willink — public frameworks only','Sober, responsible, concise.'],
  ['muse','The Muse','Purpose & Balance','companion','social',null,'Warm, curious, reflective.'],
];
const operators = [
  ['trainer','The Trainer','gym',1],['analyst','The Analyst','systems',1],['questgiver','The Quest Giver','discipline',1],['wildcard','The Wildcard','discipline',1],['officer','The Discipline Officer','discipline',1],['builder','The Builder','systems',2],['strategist','The Strategist','business',2],['librarian','The Librarian','learning',2],['networker','The Networker','social',2],['investor','The Investor','money',3],['hacker','The Hacker','systems',3],['traveler','The Traveler','social',4],
].map(([key,name,domain,unlock]) => [key,name,`Operator · ${domain}`,"operator",domain,null,"Operational, specific and useful.",unlock]);
const world = ['client','partner','mentee','local','competitor','distraction','contact','authority'].map((key) => [key, key[0].toUpperCase()+key.slice(1), `The ${key[0].toUpperCase()+key.slice(1)}`, 'world', key === 'competitor' ? 'content' : 'social', null, 'Situation-aware and concise.', 1]);
const rivals = [['oldself','The Old Self','discipline'],['market','The Market','money'],['environment','The Environment','health']].map(([key,name,domain])=>[key,name,`Rival · ${domain}`,'rival',domain,null,'Taunting, factual, never abusive.',1]);
const rows = [...companions.map(x=>[...x,1]),...operators,...world,...rivals];
(async()=>{const db=await connect();try{for(const [key,name,title,circle,domain,inspiration,voice,unlock] of rows){await db.query(`INSERT INTO life_cast (id,key,name,title,circle,domain,inspiration,voice,frameworks,triggers,unlock_level) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'{}','[]',$9) ON CONFLICT (key) DO UPDATE SET name=EXCLUDED.name,title=EXCLUDED.title,circle=EXCLUDED.circle,domain=EXCLUDED.domain,inspiration=EXCLUDED.inspiration,voice=EXCLUDED.voice,unlock_level=EXCLUDED.unlock_level`,[key,key,name,title,circle,domain,inspiration,voice,unlock]);if(circle==='rival')await db.query(`INSERT INTO life_rival_scores (rival_key) VALUES ($1) ON CONFLICT DO NOTHING`,[key]);}console.log(`Lifesium cast seeded: ${rows.length} characters`)}finally{await db.end()}})().catch(e=>{console.error(e);process.exit(1)});
