// LOT27: Points and multiplier from lifesium-bible.json

export interface RewardBreakdown {
  base: number;
  multiplier: number;
  verified?: number;
  tinkerer?: number;
  softCap?: number;
}

export function computeMultiplier(perfectDayStreak: number, heat: number): number {
  if (heat === 5) return 1; // Busted resets multiplier
  if (perfectDayStreak >= 30) return 2;
  if (perfectDayStreak >= 14) return 1.5;
  if (perfectDayStreak >= 7) return 1.25;
  if (perfectDayStreak >= 3) return 1.1;
  return 1;
}

export function computeReward(input: {
  base: number;
  streakDays: number;
  verified: boolean;
  heat: number;
  overTinkerer?: boolean; // −50 for internal tooling
}): { pts: number; xp: number; breakdown: RewardBreakdown } {
  const breakdown: RewardBreakdown = { base: input.base, multiplier: 1 };

  let pts = input.base;
  let xp = input.base;

  // Multiplier
  const mult = computeMultiplier(input.streakDays, input.heat);
  breakdown.multiplier = mult;
  pts *= mult;
  xp *= mult;

  // Verified bonus (10% crit)
  if (input.verified) {
    breakdown.verified = Math.round(0.1 * pts);
    pts += breakdown.verified;
  }

  // Tinkerer tax (never affects XP, only points)
  if (input.overTinkerer) {
    breakdown.tinkerer = -50;
    pts = Math.max(0, pts - 50);
  }

  // Soft cap: > 450 pts or > 900 XP in a day → ×0.25 for overflow
  // (This is tracked but we don't enforce here; UI enforces with message)

  return {
    pts: Math.round(pts),
    xp: Math.round(xp),
    breakdown,
  };
}

// Perfect day = 505 (both trainings) or 475 (one training) + 100 bonus
export const PERFECT_DAY_BASE = 475;
export const PERFECT_DAY_BONUS = 100;

// Skill hours = 10 PTS per hour
export const SKILL_PTS_PER_HOUR = 10;

// Rank-up multipliers for skills
export const SKILL_RANK_REWARDS = [200, 500, 1500, 4000];
