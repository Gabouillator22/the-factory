// LOT27 Game Bible engine tests. Run: npm run test:bible
import assert from "node:assert/strict";
import { computeMultiplier, computeReward, PERFECT_DAY_BONUS } from "../lib/lifesium/bible-engine";
import bible from "../migration/data/lifesium-bible.json";

const core = bible.earn_daily.filter((h) => h.core);
const total = core.reduce((sum, h) => sum + h.pts, 0) + PERFECT_DAY_BONUS;
assert.ok(total === 505 || total === 475, `perfect day total ${total}`);
assert.equal(bible.campaigns.length, 5);
assert.equal(bible.generator.rarity.reduce((s, r) => s + r.chance, 0), 100);
assert.equal(bible.vaults.items.reduce((s, v) => s + v.default_pct, 0), 100);
for (let i = 1; i < bible.ranks.length; i++) assert.ok(bible.ranks[i].xp > bible.ranks[i - 1].xp);
assert.equal(bible.atlas.encounters.length, 12);
assert.equal(bible.atlas.zones.reduce((s, z) => s + z.missions.length, 0), 45);

assert.equal(computeMultiplier(2, 0), 1);
assert.equal(computeMultiplier(3, 0), 1.1);
assert.equal(computeMultiplier(7, 0), 1.25);
assert.equal(computeMultiplier(14, 0), 1.5);
assert.equal(computeMultiplier(30, 0), 2);
assert.equal(computeMultiplier(100, 5), 1, "Busted resets the multiplier");
assert.equal(computeReward({ base: 100, streakDays: 7, verified: false, heat: 0 }).pts, 125);
const taxed = computeReward({ base: 100, streakDays: 0, verified: false, heat: 0, overTinkerer: true });
assert.equal(taxed.pts, 50);
assert.equal(taxed.xp, 100, "Tinkerer tax never removes XP");
console.log("bible tests OK");
