import { getPrisma } from "../prisma";
import { awardXp } from "./xp-engine";
import { startOfDay } from "./clock";

type Rule = Record<string, unknown>;
const STORY_RULE_KEYS = new Set(["after", "biz_client_source", "biz_clients_status", "biz_payment_status", "checkpoints_in_row", "count", "goal_metric", "habit", "habit_same_day", "all_habits_day", "heist", "manual_note", "medal", "min_value", "protocol", "quota_medal", "stage", "target_date", "template", "weekly_conversations", "weeks", "window", "window_days", "two_photos_gap_hours", "saved_places_count", "biz_revenue_cents", "protocol_runs_count", "goal_metric_days_in_range", "heat_zero_days"]);

async function passes(rule: Rule, proofData?: unknown): Promise<boolean> {
  const prisma = getPrisma();
  const proof = proofData && typeof proofData === "object" ? proofData as Record<string, unknown> : {};
  const min = (value: unknown, count: unknown) => Number(value || 0) >= Math.max(1, Number(count || 1));
  if (Object.keys(rule).some((key) => !STORY_RULE_KEYS.has(key))) return false;
  if (typeof rule.after === "string" && Date.now() < Date.parse(rule.after)) return false;
  const checks: boolean[] = [];
  if (typeof rule.target_date === "string" && !Number.isFinite(Date.parse(rule.target_date))) return false;
  if (rule.heist || rule.biz_client_source || rule.quota_medal || rule.checkpoints_in_row || rule.goal_metric_days_in_range || rule.heat_zero_days || rule.medal || rule.stage) return false;
  if (rule.protocol === "morning_protocol") checks.push((await prisma.lifeProtocolRun.count()) >= Number(rule.count || 1));
  else if (rule.protocol === "perfect_day" && typeof rule.count === "number") {
    const days = Math.max(1, Number(rule.window_days || 365));
    checks.push((await prisma.lifeProtocolRun.count({ where: { day: { gte: new Date(Date.now() - days * 86400000) } } })) >= rule.count);
  }
  if (typeof rule.template === "string") {
    const template = await prisma.lifeChallengeTemplate.findUnique({ where: { key: rule.template }, select: { id: true } });
    if (!template) return false;
    const count = await prisma.lifeMission.count({ where: { challengeTemplateId: template.id, status: "completed", verified: true } });
    checks.push(min(count, rule.count));
  }
  if (typeof rule.all_habits_day === "boolean") {
    const active = await prisma.lifeHabit.findMany({ where: { active: true }, select: { id: true } });
    const logs = await prisma.lifeHabitLog.findMany({ where: { day: { gte: new Date(Date.now() - 365 * 86400000) } }, select: { habitId: true, day: true } });
    const days = new Map<string, Set<string>>();
    for (const log of logs) { const key = log.day.toISOString().slice(0, 10); const set = days.get(key) || new Set<string>(); set.add(log.habitId); days.set(key, set); }
    checks.push([...days.values()].some((set) => active.length > 0 && active.every((habit) => set.has(habit.id))));
  }
  if (typeof rule.habit === "string") {
    const habit = await prisma.lifeHabit.findUnique({ where: { key: rule.habit }, select: { id: true } });
    if (!habit) return false;
    const days = Math.max(1, Number(rule.window_days || 365));
    const since = new Date(Date.now() - days * 86400000);
    const logs = await prisma.lifeHabitLog.findMany({ where: { habitId: habit.id, verified: true, day: { gte: since } }, orderBy: { day: "desc" }, select: { day: true, note: true } });
    const qualifying = logs.filter((log) => {
      if (rule.min_value == null) return true;
      const value = Number(String(log.note || "").match(/-?\d+(?:\.\d+)?/)?.[0]);
      return Number.isFinite(value) && value >= Number(rule.min_value);
    });
    checks.push(min(qualifying.length, rule.count));
  }
  if (Array.isArray(rule.habit_same_day) && rule.habit_same_day.length) {
    const keys = rule.habit_same_day as string[];
    const habits = await prisma.lifeHabit.findMany({ where: { key: { in: keys } }, select: { id: true } });
    if (habits.length !== keys.length) return false;
    const logs = await prisma.lifeHabitLog.findMany({ where: { habitId: { in: habits.map((item) => item.id) } }, select: { habitId: true, day: true } });
    const days = new Map<string, Set<string>>();
    for (const log of logs) { const key = log.day.toISOString().slice(0, 10); const set = days.get(key) || new Set<string>(); set.add(log.habitId); days.set(key, set); }
    checks.push([...days.values()].some((set) => habits.every((habit) => set.has(habit.id))));
  }
  if (typeof rule.biz_clients_status === "string") {
    const count = await prisma.bizClient.count({ where: { status: rule.biz_clients_status as any } });
    checks.push(min(count, rule.count));
  }
  if (typeof rule.biz_payment_status === "string") {
    const count = await prisma.bizPayment.count({ where: { status: rule.biz_payment_status as any } });
    checks.push(min(count, rule.count));
  }
  if (typeof rule.goal_metric === "string") {
    if (rule.checkpoints_in_row) return false;
    const goal = await prisma.lifeGoal.findFirst({ where: { metric: rule.goal_metric, status: "active" } });
    if (!goal || goal.target <= 0) return false;
    if (rule.goal_metric === "active_clients") checks.push((await prisma.bizClient.count({ where: { status: "actif" } })) >= goal.target);
    else if (rule.goal_metric === "mrr_cents") { const result = await prisma.bizClient.aggregate({ _sum: { mrrCents: true }, where: { status: "actif" } }); checks.push(Number(result._sum.mrrCents || 0) >= goal.target); }
    if (["body_fat_pct", "weight_kg", "total_balance_cents"].includes(rule.goal_metric) && Number.isFinite(Number(proof[rule.goal_metric]))) {
      checks.push(goal.direction === "below" ? Number(proof[rule.goal_metric]) <= goal.target : Number(proof[rule.goal_metric]) >= goal.target);
    }
    if (!["active_clients", "mrr_cents", "body_fat_pct", "weight_kg", "total_balance_cents"].includes(rule.goal_metric)) return false;
  }
  if (rule.manual_note === true) checks.push(typeof proof.note === "string" && proof.note.trim().length >= 12);
  if (typeof rule.two_photos_gap_hours === "number") {
    if (typeof proof.captureStartId !== "string" || typeof proof.captureEndId !== "string" || proof.captureStartId === proof.captureEndId) return false;
    const captures = await prisma.lifeCapture.findMany({ where: { id: { in: [proof.captureStartId, proof.captureEndId] } }, select: { id: true, takenAt: true } });
    if (captures.length !== 2) return false;
    const gap = Math.abs(captures[1].takenAt.getTime() - captures[0].takenAt.getTime()) / 3600000;
    checks.push(gap >= Number(rule.two_photos_gap_hours));
  }
  if (typeof rule.saved_places_count === "number") {
    checks.push((await prisma.lifePlace.count({ where: { visitedCount: { gt: 0 } } })) >= rule.saved_places_count);
  }
  if (typeof rule.biz_revenue_cents === "number") {
    const revenue = await prisma.bizPayment.aggregate({ _sum: { amountCents: true }, where: { status: "paye", currency: "EUR" } });
    checks.push(Number(revenue._sum.amountCents || 0) >= rule.biz_revenue_cents);
  }
  if (typeof rule.protocol_runs_count === "number") checks.push((await prisma.lifeProtocolRun.count()) >= rule.protocol_runs_count);
  if (typeof rule.weekly_conversations === "number") {
    const weeks = Math.max(1, Number(rule.weeks || 1));
    const count = await prisma.bizCalendarEvent.count({ where: { clientId: { not: null }, start: { gte: new Date(Date.now() - weeks * 7 * 86400000), lte: new Date() } } });
    checks.push(count >= rule.weekly_conversations);
  }
  return checks.length > 0 && checks.every(Boolean);
}

export async function evaluateStoryMissions() {
  const prisma = getPrisma();
  const character = await prisma.lifeCharacter.findUnique({ where: { id: "main" }, select: { level: true } });
  const level = character?.level || 1;
  const chapter = level >= 75 ? 7 : level >= 50 ? 6 : level >= 35 ? 5 : level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1;
  await prisma.lifeStoryMission.updateMany({ where: { status: "locked", chapter: { lte: chapter } }, data: { status: "available" } });
  const available = await prisma.lifeStoryMission.findMany({ where: { status: "available" }, orderBy: [{ chapter: "asc" }, { createdAt: "asc" }] });
  const completed: string[] = [];
  for (const mission of available) {
    if (!(await passes(mission.completesWhen as Rule, mission.proofData))) continue;
    const update = await prisma.lifeStoryMission.updateMany({ where: { id: mission.id, status: "available" }, data: { status: "completed", completedAt: new Date() } });
    if (!update.count) continue;
    completed.push(mission.key);
    await awardXp({ sourceType: "story_mission", sourceId: mission.id, domain: mission.domain, xpDelta: mission.xp, pointsDelta: mission.points, verified: true, reason: `Story mission passed: ${mission.titleSeed}` });
    await prisma.notification.create({ data: { id: crypto.randomUUID(), kind: "mission_passed", payload: { title: "MISSION PASSED", missionKey: mission.key, giverKey: mission.giverKey, message: mission.titleSeed, xp: mission.xp } } });
  }
  return { chapter, completed };
}

export async function getStoryProgress() {
  const prisma = getPrisma();
  const character = await prisma.lifeCharacter.findUnique({ where: { id: "main" }, select: { level: true, rankTitle: true } });
  const level = character?.level || 1;
  const chapter = level >= 75 ? 7 : level >= 50 ? 6 : level >= 35 ? 5 : level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1;
  const missions = await prisma.lifeStoryMission.findMany({ where: { chapter }, orderBy: { createdAt: "asc" } });
  const withProgress = await Promise.all(missions.map(async (mission) => {
    const rule = mission.completesWhen as Rule;
    let current: number | null = null, target: number | null = null;
    if (typeof rule.template === "string") {
      const template = await prisma.lifeChallengeTemplate.findUnique({ where: { key: rule.template }, select: { id: true } });
      if (template) { current = await prisma.lifeMission.count({ where: { challengeTemplateId: template.id, status: "completed", verified: true } }); target = Number(rule.count || 1); }
    } else if (typeof rule.saved_places_count === "number") {
      current = await prisma.lifePlace.count({ where: { visitedCount: { gt: 0 } } }); target = rule.saved_places_count;
    } else if (typeof rule.biz_revenue_cents === "number") {
      const revenue = await prisma.bizPayment.aggregate({ _sum: { amountCents: true }, where: { status: "paye", currency: "EUR" } });
      current = Number(revenue._sum.amountCents || 0); target = rule.biz_revenue_cents;
    } else if (typeof rule.protocol_runs_count === "number") {
      current = await prisma.lifeProtocolRun.count(); target = rule.protocol_runs_count;
    }
    return { ...mission, progress: current === null || target === null ? null : { current: Math.min(current, target), target, ratio: Math.min(1, current / Math.max(1, target)) } };
  }));
  return { chapter, level, rankTitle: character?.rankTitle || "Rookie", missions: withProgress };
}

export async function runMorningProtocol() {
  const prisma = getPrisma();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: process.env.LIFESIUM_TZ || "Asia/Bangkok", hour: "2-digit", hour12: false }).format(now));
  const day = startOfDay(now);
  if (hour >= 8) return { complete: false, reason: "deadline_passed" };
  const required = ["weigh_in", "belief_matrix", "hypnosis_am", "pullups_50", "swim"];
  const habits = await prisma.lifeHabit.findMany({ where: { active: true, key: { in: required } }, select: { id: true, key: true } });
  if (habits.length !== required.length) return { complete: false, reason: "habits_not_seeded" };
  const logs = await prisma.lifeHabitLog.findMany({ where: { day, habitId: { in: habits.map((habit) => habit.id) } }, select: { habitId: true, verified: true } });
  if (!habits.every((habit) => logs.some((log) => log.habitId === habit.id && log.verified))) return { complete: false, reason: "protocol_incomplete" };
  try { await prisma.lifeProtocolRun.create({ data: { day, habitKeys: required } }); }
  catch (error: any) { if (error?.code === "P2002") return { complete: true, alreadyAwarded: true }; throw error; }
  await awardXp({ sourceType: "morning_protocol", sourceId: day.toISOString().slice(0, 10), domain: "discipline", xpDelta: 25, pointsDelta: 10, verified: true, reason: "Morning protocol completed" });
  const count = await prisma.lifeProtocolRun.count();
  const recent = await prisma.lifeProtocolRun.findMany({ orderBy: { day: "desc" }, take: 100, select: { day: true } });
  let streak = 0;
  for (let index = 0; index < recent.length; index++) {
    const expected = new Date(day); expected.setDate(day.getDate() - index);
    if (recent[index].day.toISOString().slice(0, 10) !== expected.toISOString().slice(0, 10)) break;
    streak++;
  }
  const badgeKey = streak >= 90 ? "protocol_90" : streak >= 30 ? "protocol_30" : streak >= 7 ? "protocol_7" : null;
  if (badgeKey) {
    const badge = await prisma.lifeBadge.findUnique({ where: { key: badgeKey } });
    if (badge) await prisma.lifeBadgeAward.create({ data: { badgeId: badge.id } }).catch((error: any) => { if (error?.code !== "P2002") throw error; });
  }
  return { complete: true, streak, total: count };
}
