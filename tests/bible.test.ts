// LOT27 Bible tests
import { describe, it, expect } from 'vitest';
import { computeMultiplier, computeReward, PERFECT_DAY_BONUS } from '../lib/lifesium/bible-engine';

// Load bible at test time
let b: any;
beforeAll(() => {
  b = require('../migration/data/lifesium-bible.json');
});

describe('LOT27 Bible Validation', () => {
  it('validate: 5 campaigns exist', () => {
    expect(b.campaigns).toHaveLength(5);
    expect(b.campaigns.map((c) => c.key)).toEqual(['empire', 'icon', 'olympian', 'mercenary', 'iron_discipline']);
  });

  it('validate: raretys sum to 100', () => {
    const sum = b.generator.rarity.reduce((s, r) => s + r.chance, 0);
    expect(sum).toBe(100);
  });

  it('validate: vaults sum to 100', () => {
    const sum = b.vaults.items.reduce((s, v) => s + v.default_pct, 0);
    expect(sum).toBe(100);
  });

  it('validate: ranks increasing', () => {
    for (let i = 1; i < b.ranks.length; i++) {
      expect(b.ranks[i].xp).toBeGreaterThan(b.ranks[i - 1].xp);
    }
  });

  it('perfect day: 505 or 475', () => {
    const core = b.earn_daily.filter((h) => h.core);
    const all = core.reduce((s, h) => s + h.pts, 0) + PERFECT_DAY_BONUS;
    expect([505, 475]).toContain(all);
  });

  it('multiplier: 1.1 at 3 days', () => {
    expect(computeMultiplier(3, 0)).toBe(1.1);
  });

  it('multiplier: 1.25 at 7 days', () => {
    expect(computeMultiplier(7, 0)).toBe(1.25);
  });

  it('multiplier: 1.5 at 14 days', () => {
    expect(computeMultiplier(14, 0)).toBe(1.5);
  });

  it('multiplier: 2 at 30 days', () => {
    expect(computeMultiplier(30, 0)).toBe(2);
  });

  it('multiplier: 1 at heat 5 (Busted)', () => {
    expect(computeMultiplier(100, 5)).toBe(1);
  });

  it('reward: computes pts and xp', () => {
    const r = computeReward({ base: 100, streakDays: 0, verified: false, heat: 0 });
    expect(r.pts).toBe(100);
    expect(r.xp).toBe(100);
  });

  it('reward: multiplier applied', () => {
    const r = computeReward({ base: 100, streakDays: 7, verified: false, heat: 0 });
    expect(r.pts).toBe(125); // 100 * 1.25
    expect(r.breakdown.multiplier).toBe(1.25);
  });

  it('reward: verified bonus ~10%', () => {
    const r = computeReward({ base: 100, streakDays: 0, verified: true, heat: 0 });
    expect(r.pts).toBeGreaterThan(100);
    expect(r.breakdown.verified).toBeDefined();
  });

  it('reward: Tinkerer tax −50', () => {
    const r = computeReward({ base: 100, streakDays: 0, verified: false, heat: 0, overTinkerer: true });
    expect(r.pts).toBe(50);
    expect(r.breakdown.tinkerer).toBe(-50);
  });

  it('campaign: each mission belongs to one campaign', () => {
    const missionCamps = b.campaign_missions.map((m) => m.campaign);
    for (const m of missionCamps) {
      expect(b.campaigns.map((c) => c.key)).toContain(m);
    }
  });

  it('atlas: 12 encounters', () => {
    expect(b.atlas.encounters).toHaveLength(12);
  });

  it('atlas: zone missions count', () => {
    const count = b.atlas.zones.reduce((s, z) => s + z.missions.length, 0);
    expect(count).toBe(45);
  });

  it('skills: 9 skills', () => {
    expect(b.skills.items).toHaveLength(9);
  });

  it('ranks: 10 total', () => {
    expect(b.ranks).toHaveLength(10);
    expect(b.ranks[9].title).toBe('Icon');
    expect(b.ranks[9].xp).toBe(180000);
  });
});
