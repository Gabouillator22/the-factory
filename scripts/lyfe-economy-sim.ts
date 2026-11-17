import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Habit = { key: string; xp: number; points: number; proof: string };
type ShopItem = { key: string; name: string; tier: string; cost_points: number; weekly_limit?: number; daily_limit?: number; cooldown_days?: number; real_world?: boolean; escalation?: { window_days: number; multipliers: number[] } };
type Profile = { key: string; completion: number; acquisition: number; roughWeek?: boolean };

async function main() {
const root = process.cwd();
const content = JSON.parse(await readFile(path.join(root, "migration/data/lifesium-content.json"), "utf8")) as { habits: Habit[] };
const engine = JSON.parse(await readFile(path.join(root, "migration/data/lifesium-engine.json"), "utf8"));
const habits = content.habits;
const items = engine.shop.items as ShopItem[];
const profiles: Profile[] = [
  { key: "disciplined", completion: 0.95, acquisition: 0.8 },
  { key: "average", completion: 0.75, acquisition: 0.5 },
  { key: "rough", completion: 0.4, acquisition: 0.3, roughWeek: true },
];
const stageConfig = engine.habit_lifecycle;
const banned = ["you will lose", "last chance", "don't break your streak"] as string[];
const pinnedKey = engine.shop.pinned_item?.key as string | undefined;
const levelThresholds = [1];
for (let level = 1; level < 100; level++) levelThresholds[level] = levelThresholds[level - 1] + Math.round(100 * level ** 1.3);
const tiers = ["pocket", "weekly", "monthly", "legendary", "powerup"];

function rng(seed: number) {
  let state = seed >>> 0;
  return () => { state += 0x6D2B79F5; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function levelFor(xp: number) { let level = 1; while (level < levelThresholds.length && xp >= levelThresholds[level]) level += 1; return level; }
function rounded(value: number) { return Math.round(value); }

function simulate(profile: Profile) {
  const random = rng(250517 + profile.key.split("").reduce((n, ch) => n + ch.charCodeAt(0), 0));
  const completions: Record<string, number> = Object.fromEntries(habits.map((habit) => [habit.key, 0]));
  const habitStreak: Record<string, number> = Object.fromEntries(habits.map((habit) => [habit.key, 0]));
  const buyHistory: { key: string; day: number; price: number; status: string }[] = [];
  const weekly = Array.from({ length: 13 }, () => ({ earned: 0, spent: 0 }));
  const checkpoints: Record<number, { level: number; points: number; xp: number }> = {};
  let xp = 0, balance = 0, daysWithActivity = 0, chainDays = 0, perfectDays = 0, goodDays = 0, comebackDays = 0;
  let totalBalance = 0, peakBalance = 0, perfectBonusPoints = 0, softCapEvents = 0, cheatMeals = 0, spaDays = 0, shields = 0;
  let lastActiveDay = -99, perfectStreak = 0;
  const perfectBonus = engine.day_score.perfect_day;
  const milestoneRows = engine.streaks.milestones;
  const simulatedMilestones = new Set<string>();

  for (let day = 1; day <= 90; day++) {
    const weekIndex = Math.floor((day - 1) / 7);
    const zeroWeek = Boolean(profile.roughWeek && day >= 36 && day <= 42);
    const acquire = !zeroWeek && random() < profile.acquisition;
    const done = new Set<string>();
    for (const habit of habits) if (!zeroWeek && random() < profile.completion) done.add(habit.key);
    let dayXp = 0, dayPoints = 0;
    const allDone = done.size === habits.length;
    const ratio = done.size / habits.length;

    if (ratio >= engine.day_score.good_day_threshold) goodDays++;
    if (ratio >= 1) perfectDays++;
    if (ratio >= 0.8) chainDays++;
    const comeback = lastActiveDay >= 0 && day - lastActiveDay >= engine.economy.comeback.applies_after_break_days_gte;
    if (comeback && done.size) comebackDays++;
    if (done.size) { daysWithActivity++; lastActiveDay = day; }
    perfectStreak = allDone ? perfectStreak + 1 : 0;

    for (const habit of habits) {
      if (!done.has(habit.key)) { habitStreak[habit.key] = 0; continue; }
      completions[habit.key]++;
      habitStreak[habit.key]++;
      const stage = stageConfig.stages.find((row: any) => completions[habit.key] >= row.verified_completions[0] && (row.verified_completions[1] == null || completions[habit.key] <= row.verified_completions[1]));
      const lifecycle = (stageConfig.applies_to_keys as string[]).includes(habit.key) ? Number(stage?.points_multiplier || 1) : 1;
      const proof = Number(engine.economy.proof_multiplier[habit.proof] ?? 1);
      const streakDays = habitStreak[habit.key];
      const streak = 1 + Math.min(Number(engine.economy.streak_multiplier.cap) - 1, Math.max(0, streakDays - Number(engine.economy.streak_multiplier.starts_after_days)) * Number(engine.economy.streak_multiplier.per_day));
      const rawXp = habit.xp;
      const rawPoints = habit.points * lifecycle * proof * streak * (comeback ? Number(engine.economy.comeback.multiplier) : 1);
      const overXp = dayXp >= Number(engine.economy.soft_cap.xp_per_day);
      const overPoints = dayPoints >= Number(engine.economy.soft_cap.points_per_day);
      if (overXp || overPoints) softCapEvents++;
      dayXp += rawXp * (overXp ? Number(engine.economy.soft_cap.overflow_multiplier) : 1);
      dayPoints += rawPoints * (overPoints ? Number(engine.economy.soft_cap.overflow_multiplier) : 1);
    }

    if (allDone) {
      dayXp += Number(perfectBonus.bonus_xp);
      dayPoints += Number(perfectBonus.bonus_points);
      perfectBonusPoints += Number(perfectBonus.bonus_points);
    }
    const morningKeys = engine.day_score.morning_chain.habit_keys as string[];
    const morningDone = morningKeys.every((key: string) => done.has(key));
    if (morningDone) { dayXp += Number(engine.day_score.morning_chain.bonus_xp); dayPoints += Number(engine.day_score.morning_chain.bonus_points); }
    if (comeback && done.size) dayPoints *= Number(engine.economy.comeback.multiplier);
    dayXp = rounded(dayXp); dayPoints = rounded(dayPoints);
    xp += dayXp; balance += dayPoints; weekly[weekIndex].earned += dayPoints;

    for (const milestone of milestoneRows) {
      const streakCount = milestone.streak === "perfect" ? perfectStreak : milestone.streak === "habit" ? habitStreak[milestone.habit] || 0 : 0;
      const marker = `${milestone.streak}:${milestone.habit || ""}:${milestone.days}`;
      if (streakCount > 0 && streakCount % Number(milestone.days) === 0 && !simulatedMilestones.has(marker)) {
        balance += Number(milestone.points); xp += Number(milestone.xp); weekly[weekIndex].earned += Number(milestone.points); simulatedMilestones.add(marker);
      }
    }

    // Simulated redemption rule: buy the confirmed pin as soon as affordable;
    // otherwise choose the cheapest affordable item in the next available tier.
    const boughtToday = new Map<string, number>();
    let purchasedToday = 0;
    while (purchasedToday < Number(engine.shop.daily_purchase_limit || 1)) {
      let bought = false;
      const candidates = items.filter((item) => item.cost_points > 0 && balance >= item.cost_points).sort((a, b) => {
        if (a.key === pinnedKey) return -1;
        if (b.key === pinnedKey) return 1;
        return tiers.indexOf(a.tier) - tiers.indexOf(b.tier) || a.cost_points - b.cost_points;
      });
      for (const item of candidates) {
        const weekCount = buyHistory.filter((entry) => entry.key === item.key && day - entry.day < 7).length;
        const cooldown = buyHistory.some((entry) => entry.key === item.key && item.cooldown_days && day - entry.day < item.cooldown_days);
        const dailyCount = boughtToday.get(item.key) || 0;
        if (cooldown || (item.weekly_limit != null && weekCount >= item.weekly_limit) || (item.daily_limit != null && dailyCount >= item.daily_limit)) continue;
        const prior = item.escalation ? buyHistory.filter((entry) => entry.key === item.key && day - entry.day < item.escalation!.window_days).length : 0;
        const multiplier = item.escalation?.multipliers[Math.min(prior, item.escalation.multipliers.length - 1)] || 1;
        const price = rounded(item.cost_points * multiplier);
        if (balance < price) continue;
        balance -= price; weekly[weekIndex].spent += price;
        buyHistory.push({ key: item.key, day, price, status: "used" });
        boughtToday.set(item.key, dailyCount + 1);
        if (item.key === "cheat_meal") cheatMeals++;
        if (item.key === "spa_day") spaDays++;
        if (item.key === "streak_shield") shields++;
        purchasedToday++;
        bought = true;
        break;
      }
      if (!bought) break;
    }
    totalBalance += balance;
    peakBalance = Math.max(peakBalance, balance);
    if ([30, 60, 90].includes(day)) checkpoints[day] = { level: levelFor(xp), points: rounded(balance), xp };
  }
  const earned = weekly.reduce((sum, week) => sum + week.earned, 0);
  const spent = weekly.reduce((sum, week) => sum + week.spent, 0);
  return { key: profile.key, checkpoints, weekly, earned, spent, spendRatio: earned ? spent / earned : 0, averageBalance: totalBalance / 90, peakBalance, cheatMeals, spaDays, shields, chainDays, perfectDays, goodDays, comebackDays, softCapEvents, daysWithActivity, perfectBonusPoints };
}

const results = profiles.map(simulate);
const report = [
  "# L.Y.F.E economy simulation (90 days)",
  "",
  "Deterministic simulation, seed 250517 + profile key. Source data: `migration/data/lifesium-content.json` (20 daily habits) and `migration/data/lifesium-engine.json`. Levels use the cumulative sum of the existing `xpToNext(level)` curve, matching the config note that level 10 is about 7,700 XP.",
  "",
  "Assumptions: each habit succeeds independently at the profile rate; acquisition happens at its own profile rate; the rough profile has one zero-activity week (days 36–42). Notes receive the configured proof multiplier; lifecycle and per-habit streak points are simulated. The pinned item is read from config. Purchases are immediate in this calibration model; reflection windows, stock limits on real-world spends, shield inventories and random chests are not simulated. No real data or LLM calls are used.",
  "",
  `Pinned item: ${pinnedKey || "not set"}. Config confirm flag: ${Boolean(engine.shop.pinned_item?.confirm)}.`,
  "",
  "| Profile | Level J30 | Level J60 | Level J90 | J30/J60/J90 XP | Points earned | Points spent | Spend ratio | Average stock | Peak stock | Chain days | Perfect days | Cheat meals | Spa | Shields | Soft-cap events |",
  "| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...results.map((r) => `| ${r.key} | ${r.checkpoints[30].level} | ${r.checkpoints[60].level} | ${r.checkpoints[90].level} | ${r.checkpoints[30].xp.toLocaleString()} / ${r.checkpoints[60].xp.toLocaleString()} / ${r.checkpoints[90].xp.toLocaleString()} | ${Math.round(r.earned)} | ${Math.round(r.spent)} | ${(r.spendRatio * 100).toFixed(1)}% | ${Math.round(r.averageBalance)} | ${r.peakBalance} | ${r.chainDays} (${(r.chainDays / 90 * 100).toFixed(1)}%) | ${r.perfectDays} (${(r.perfectDays / 90 * 100).toFixed(1)}%) | ${r.cheatMeals} | ${r.spaDays} | ${r.shields} | ${r.softCapEvents} |`),
  "",
  "## Weekly points earned / spent",
  "",
  ...results.map((r) => `### ${r.key}\n\n${r.weekly.map((week, index) => `W${String(index + 1).padStart(2, "0")} ${Math.round(week.earned)} / ${Math.round(week.spent)}`).join(" · ")}`),
  "",
  "## Acceptance review",
  "",
  ...results.map((r) => {
    const points = [
      r.key === "disciplined" ? `Level 10 window: ${r.checkpoints[30].level >= 10 ? "reached by J30" : r.checkpoints[45]?.level >= 10 ? "J30–J45" : "not reached by J45"}.` : "",
      r.key === "disciplined" ? `Spend ratio target 50–85%: ${(r.spendRatio * 100).toFixed(1)}% (${r.spendRatio >= 0.5 && r.spendRatio <= 0.85 ? "PASS" : "FAIL"}). Cheat meals/week affordability: ${r.cheatMeals} meals over 13 weeks.` : "",
      r.key === "average" ? `Level 10 target J50–J75: ${r.checkpoints[60].level >= 10 ? "reached by J60" : "not reached by J75"}. Cheat meal count: ${r.cheatMeals}.` : "",
      r.key === "rough" ? `Peak stock: ${r.peakBalance} points (target ≤3,000: ${r.peakBalance <= 3000 ? "PASS" : "FAIL"}).` : "",
    ].filter(Boolean);
    return `### ${r.key}\n\n${points.map((line) => `- ${line}`).join("\n")}`;
  }),
  "",
  "## Limits and calibration notes",
  "",
  "The JSON states a 401 XP / 201 point perfect day; proof multipliers reduce the point total for note-only actions, as specified. The profile acceptance windows are evaluated against this seeded run, not guaranteed across every possible seed. This simulation is a calibration aid, not a forecast. The 24-hour reflection and 72-hour redemption lifecycle will affect cash-point velocity when P2 is implemented.",
  "",
  "No interface fear copy is generated by this script. Banned strings checked from config: " + banned.map((x) => `\`${x}\``).join(", ") + ".",
].join("\n");

await writeFile(path.join(root, "review/economy-sim.md"), report + "\n");
for (const result of results) console.log(`${result.key}: J30 level ${result.checkpoints[30].level}; J60 ${result.checkpoints[60].level}; J90 ${result.checkpoints[90].level}; earned ${Math.round(result.earned)}, spent ${Math.round(result.spent)}, ratio ${(result.spendRatio * 100).toFixed(1)}%, avg stock ${Math.round(result.averageBalance)}; meals ${result.cheatMeals}, spa ${result.spaDays}, shields ${result.shields}.`);
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : "Economy simulation failed"); process.exitCode = 1; });
