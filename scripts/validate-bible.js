// Checks migration/data/lifesium-bible.json for internal consistency. No DB, no network.
const b = require('../migration/data/lifesium-bible.json');
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

const camp = new Set(b.campaigns.map((c) => c.key));
const seasons = new Set(b.seasons.map((s) => s.key));
ok(b.campaigns.length === 5, 'five campaigns');

const keys = [...b.campaign_missions, ...b.side_missions].map((m) => m.key);
ok(new Set(keys).size === keys.length, 'mission keys unique: ' + keys.filter((k, i) => keys.indexOf(k) !== i));
for (const m of b.campaign_missions) { ok(camp.has(m.campaign), `bad campaign ${m.key}`); ok(seasons.has(m.season), `bad season ${m.key}`); ok(Number.isFinite(m.reward), `reward ${m.key}`); }
for (const m of b.side_missions) ok(camp.has(m.campaign), `bad side campaign ${m.key}`);
for (const h of b.earn_daily) ok(camp.has(h.campaign), `habit campaign ${h.key}`);

const core = b.earn_daily.filter((h) => h.core);
const all = sum(core, (h) => h.pts) + b.perfect_day_bonus;
const oneTraining = all - 30;
ok(all === 505 && oneTraining === 475, `perfect day totals ${all}/${oneTraining}`);

ok(sum(b.generator.rarity, (r) => r.chance) === 100, 'rarity chances sum to 100');
ok(sum(b.vaults.items, (v) => v.default_pct) === 100, 'vault pct sum to 100');
for (let i = 1; i < b.ranks.length; i++) ok(b.ranks[i].xp > b.ranks[i - 1].xp, 'ranks increasing at ' + i);
for (let i = 1; i < b.chapters.length; i++) ok(new Date(b.chapters[i].start) - new Date(b.chapters[i - 1].end) === 86400000, 'chapters contiguous at ' + i);
ok(b.chapters[b.chapters.length - 1].end === b.seasons[0].end, 'S1 ends with last chapter');
ok(b.atlas.encounters.length === 12, 'twelve encounters');
const zoneMissions = sum(b.atlas.zones, (z) => z.missions.length);
ok(zoneMissions === 45, 'zone missions ' + zoneMissions);
ok(b.atlas.zones.every((z) => z.missions.every((m) => ['C', 'R', 'E', 'L'].includes(m[2]))), 'zone rarity codes');
ok(b.skills.items.length === 9, 'nine skills');
ok(b.bank.items.every((i) => i.cost > 0), 'bank costs');
ok(Math.max(...b.bank.items.filter((i) => i.tier === 'big').map((i) => i.cost)) === 10000, 'big tier top 10000');
const tiers = ['quick', 'mid', 'big'];
ok(b.bank.items.every((i) => tiers.includes(i.tier)), 'bank tiers');
ok(b.heat.shop_locked_at === 3 && b.heat.busted_at === 5, 'heat thresholds');

// Economy sanity: a strong week, multiplier x1.25 at 7 days, at ~475/day
const week = 7 * oneTraining;
console.log(JSON.stringify({
  perfect_day_pts_both_trainings: all, perfect_day_pts_one_training: oneTraining,
  week_at_x1_25_pts: Math.round(week * 1.25), week_at_x1_pts: week,
  days_to_level_10_at_475_x1_25: Math.round(180000 / (oneTraining * 1.25)),
  days_to_spa_at_one_perfect_day: +(1500 / oneTraining).toFixed(1),
  zone_missions: zoneMissions, campaign_missions: b.campaign_missions.length, side_missions: b.side_missions.length,
}, null, 2));
if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('BIBLE OK');
