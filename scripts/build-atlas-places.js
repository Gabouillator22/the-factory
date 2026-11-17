// Joins Bible zone missions + encounters to geocoded places -> migration/data/lifesium-atlas-places.json (adds missions[] and encounter hooks).
const fs = require('fs');
const f = 'migration/data/lifesium-atlas-places.json';
const places = JSON.parse(fs.readFileSync(f, 'utf8'));
const bible = require('../migration/data/lifesium-bible.json');
const PTS = { C: 30, R: 75, E: 150, L: 400 };
const alias = [
  [/nai harn lake/i, 'nai_harn_lake'], [/nai harn beach/i, 'nai_harn_beach'], [/phromthep|promthep/i, 'laem_phromthep'],
  [/black rock/i, 'black_rock_viewpoint'], [/ya nui beach/i, 'ya_nui_beach'], [/^ya nui$/i, 'windmill_viewpoint'],
  [/rawai seafood/i, 'rawai_seafood_market'], [/chalong pier/i, 'chalong_pier'], [/^rawai$/i, 'rawai_beach'],
  [/big buddha/i, 'big_buddha'], [/kata noi/i, 'kata_noi_beach'], [/^kata$/i, 'kata_beach'], [/karon viewpoint/i, 'karon_viewpoint'],
  [/^karon$/i, 'karon_beach'], [/freedom beach/i, 'freedom_beach'], [/^patong$/i, 'paradise_beach'], [/kamala/i, 'kamala_beach'], [/surin/i, 'surin_beach'],
  [/mai khao/i, 'mai_khao_beach'], [/nai yang/i, 'nai_yang_beach'], [/nai thon/i, 'nai_thon_beach'], [/bang tao/i, 'bang_tao_beach'],
  [/thalang road/i, 'thalang_road'], [/khao rang/i, 'khao_rang'], [/toh sae/i, 'monkey_hill'], [/saphan hin/i, 'saphan_hin'],
  [/banzaan/i, 'banzaan_market'], [/^phuket town$/i, 'chillva_market'], [/naka/i, 'naka_market'], [/^old town$/i, 'jui_tui_shrine'],
  [/cape panwa/i, 'cape_panwa'], [/bang pae/i, 'bang_pae_waterfall'], [/^khao phra thaeo$/i, 'ton_sai_waterfall'], [/kathu wake/i, 'kathu_wake_park'],
  [/^kathu$/i, 'kathu_waterfall'], [/coral/i, 'coral_island'], [/racha/i, 'racha_island'], [/phi phi/i, 'phi_phi'], [/phang nga/i, 'phang_nga_bay'],
  [/koh yao/i, 'koh_yao_noi'], [/similan/i, 'similan_islands'],
];
const unmatched = [];
for (const k of Object.keys(places)) { places[k].missions = []; places[k].encounter = null; }
for (const z of bible.atlas.zones) for (const [title, where, rarity] of z.missions) {
  let key = alias.find(([re]) => re.test(where))?.[1];
  // Specific titles override the generic "where" (the Bible lists some places twice under one area)
  if (/black rock/i.test(title)) key = 'black_rock_viewpoint';
  if (/kitesurf intro/i.test(title)) key = 'rawai_kite';
  if (/windmill/i.test(title)) key = 'windmill_viewpoint';
  if (/zipline/i.test(title)) key = 'kathu_zipline';
  if (/kitesurf session/i.test(title)) key = 'nai_yang_beach';
  if (/surf lesson/i.test(title)) key = 'kata_beach';
  if (/sunday walking street/i.test(title)) key = 'thalang_road';
  if (/jui tui/i.test(title)) key = 'jui_tui_shrine';
  if (/chillva/i.test(title)) key = 'chillva_market';
  if (/ton sai/i.test(title)) key = 'ton_sai_waterfall';
  if (/waterfall hike/i.test(title)) key = 'bang_pae_waterfall';
  if (/sirinat/i.test(title)) key = 'sirinat_park';
  if (/sunset session/i.test(title)) key = 'kamala_beach';
  if (/run saphan/i.test(title)) key = 'saphan_hin';
  if (!key || !places[key]) { unmatched.push(`${title} @ ${where}`); continue; }
  places[key].missions.push({ title, rarity, pts: PTS[rarity], zone: z.key });
}
const hooks = { monk: 'wat_chalong', fighter: 'soi_ta_iad', fisherman: 'rawai_pier', elder: 'thalang_road' };
for (const e of bible.atlas.encounters) if (hooks[e.key] && places[hooks[e.key]]) places[hooks[e.key]].encounter = { key: e.key, name: e.name, parts: e.parts, unlock: e.unlock };
const order = { C: 1, R: 2, E: 3, L: 4 };
const col = { beach: 'beaches', viewpoint: 'viewpoints', temple: 'temples', cafe: 'cafes', gym: 'gyms', market: 'markets', island: 'islands' };
for (const p of Object.values(places)) {
  p.rarity = p.missions.reduce((m, x) => (order[x.rarity] > order[m] ? x.rarity : m), p.missions.length ? 'C' : (p.encounter ? 'R' : 'C'));
  p.collection = col[p.category] || null;
  p.pin = p.encounter ? 'encounter' : p.missions.length ? 'activity' : 'collectible';
}
fs.writeFileSync(f, JSON.stringify(places, null, 1));
const withPin = Object.values(places).filter((p) => p.lat);
console.log('places with coords', withPin.length, 'of', Object.keys(places).length, '| missions linked', Object.values(places).reduce((s, p) => s + p.missions.length, 0), 'of 45');
console.log('unmatched', unmatched);
