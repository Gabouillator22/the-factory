import { getPrisma } from "../prisma";
import { awardXp } from "./xp-engine";
import { startOfDay } from "./clock";

type Rule = Record<string, unknown>;
const HABIT_KEYS: Record<string, string> = {
  "Morning mirror photo": "morning_mirror", "Bed made": "bed_made", "Scale": "scale",
  "First light": "first_light", "Workspace ready": "workspace", "Acquisition block 60 min": "acquisition_block",
  "Gym session": "gym_session", "Cardio": "cardio", "Clean meal": "clean_meal", "Sun 20 min": "tan_20",
  "Breathwork": "breathwork", "Read 30 min": "read_30", "Publish a piece": "publish",
  "Sleep before 23:00": "sleep_before_23", "No impulsive spend": "no_spend",
};

async function passes(rule: Rule, proofData?: unknown): Promise<boolean> {
  const prisma = getPrisma();
  const proof = proofData && typeof proofData === "object" ? proofData as Record<string, unknown> : {};
  const min = (value: unknown, count: unknown) => Number(value || 0) >= Math.max(1, Number(count || 1));
  if (rule.protocol === "morning_protocol") return (await prisma.lifeProtocolRun.count()) >= Number(rule.count || 1);
  if (typeof rule.template === "string") {
    const template = await prisma.lifeChallengeTemplate.findUnique({ where: { key: rule.template }, select: { id: true } });
    if (!template) return false;
    const count = await prisma.lifeMission.count({ where: { challengeTemplateId: template.id, status: "completed", verified: true } });
    if (!min(count, rule.count)) return false;
  }
  if (typeof rule.all_habits_day === "boolean") {
    const active = await prisma.lifeHabit.findMany({ where: { active: true }, select: { id: true } });
    const logs = await prisma.lifeHabitLog.findMany({ where: { day: { gte: new Date(Date.now() - 365 * 86400000) } }, select: { habitId: true, day: true } });
    const days = new Map<string, Set<string>>();
    for (const log of logs) { const key = log.day.toISOString().slice(0, 10); const set = days.get(key) || new Set<string>(); set.add(log.habitId); days.set(key, set); }
    return [...days.values()].some((set) => active.length > 0 && active.every((habit) => set.has(habit.id)));
  }
  if (typeof rule.habit === "string") {
    const habit = await prisma.lifeHabit.findFirst({ where: { name: { contains: Object.entries(HABIT_KEYS).find(([, key]) => key === rule.habit)?.[0] || rule.habit, mode: "insensitive" } }, select: { id: true } });
    if (!habit) return false;
    const logs = await prisma.lifeHabitLog.findMany({ where: { habitId: habit.id, verified: true }, orderBy: { day: "desc" }, take: 365, select: { day: true } });
    const currentDay = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: process.env.LIFESIUM_TZ || "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) + "T00:00:00Z");
    let streak = 0;
    for (let index = 0; index < logs.length; index++) {
      const expected = new Date(currentDay); expected.setUTCDate(currentDay.getUTCDate() - index);
      if (logs[index].day.toISOString().slice(0, 10) !== expected.toISOString().slice(0, 10)) break;
      streak++;
    }
    if (!min(streak, rule.streak)) return false;
  }
  if (Array.isArray(rule.habit_same_day) && rule.habit_same_day.length) {
    const names = (rule.habit_same_day as string[]).map((key) => Object.entries(HABIT_KEYS).find(([, value]) => value === key)?.[0] || key);
    const habits = await prisma.lifeHabit.findMany({ where: { name: { in: names, mode: "insensitive" } }, select: { id: true } });
    if (habits.length !== names.length) return false;
    const logs = await prisma.lifeHabitLog.findMany({ where: { habitId: { in: habits.map((item) => item.id) } }, select: { habitId: true, day: true } });
    const days = new Map<string, Set<string>>();
    for (const log of logs) { const key = log.day.toISOString().slice(0, 10); const set = days.get(key) || new Set<string>(); set.add(log.habitId); days.set(key, set); }
    if (![...days.values()].some((set) => habits.every((habit) => set.has(habit.id)))) return false;
  }
  if (typeof rule.biz_clients_status === "string") {
    const count = await prisma.bizClient.count({ where: { status: rule.biz_clients_status as any } });
    if (!min(count, rule.count)) return false;
  }
  if (typeof rule.biz_payment_status === "string") {
    const count = await prisma.bizPayment.count({ where: { status: rule.biz_payment_status as any } });
    if (!min(count, rule.count)) return false;
  }
  if (typeof rule.biz_client_source === "string") return false; // Business client records do not currently store an acquisition source.
  if (rule.body_metric === true && !Number.isFinite(Number(proof.body_fat_pct))) return false;
  if (typeof rule.goal_metric === "string") {
    const goal = await prisma.lifeGoal.findFirst({ where: { metric: rule.goal_metric, status: "active" } });
    if (!goal || goal.target <= 0) return false;
    if (rule.goal_metric === "active_clients") return (await prisma.bizClient.count({ where: { status: "actif" } })) >= goal.target;
    if (rule.goal_metric === "mrr_cents") { const result = await prisma.bizClient.aggregate({ _sum: { mrrCents: true }, where: { status: "actif" } }); return Number(result._sum.mrrCents || 0) >= goal.target; }
    if (["body_fat_pct", "weight_kg", "total_balance_cents"].includes(rule.goal_metric) && Number.isFinite(Number(proof[rule.goal_metric]))) {
      return goal.direction === "below" ? Number(proof[rule.goal_metric]) <= goal.target : Number(proof[rule.goal_metric]) >= goal.target;
    }
    return false;
  }
  if (rule.manual_note === true && typeof proof.note === "string" && proof.note.trim().length >= 12) return true;
  if (typeof rule.two_photos_gap_hours === "number") {
    if (typeof proof.captureStartId !== "string" || typeof proof.captureEndId !== "string" || proof.captureStartId === proof.captureEndId) return false;
    const captures = await prisma.lifeCapture.findMany({ where: { id: { in: [proof.captureStartId, proof.captureEndId] } }, select: { id: true, takenAt: true } });
    if (captures.length !== 2) return false;
    const gap = Math.abs(captures[1].takenAt.getTime() - captures[0].takenAt.getTime()) / 3600000;
    return gap >= Number(rule.two_photos_gap_hours);
  }
  if (Array.isArray(rule.goal_metric_days_in_range)) return false; // Requires structured time-series goal measurements.
  if (typeof rule.heat_zero_days === "number") return false; // No heat ledger is present in this schema yet.
  return false;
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
  return { chapter, level, rankTitle: character?.rankTitle || "Rookie", missions };
}

export async function runMorningProtocol() {
  const prisma = getPrisma();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: process.env.LIFESIUM_TZ || "Asia/Bangkok", hour: "2-digit", hour12: false }).format(now));
  const day = startOfDay(now);
  if (hour >= 10) return { complete: false, reason: "deadline_passed" };
  const required = ["Morning mirror photo", "Bed made", "Scale", "First light", "Workspace ready"];
  const habits = await prisma.lifeHabit.findMany({ where: { active: true, name: { in: required } }, select: { id: true, name: true } });
  if (habits.length !== required.length) return { complete: false, reason: "habits_not_seeded" };
  const logs = await prisma.lifeHabitLog.findMany({ where: { day, habitId: { in: habits.map((habit) => habit.id) } }, select: { habitId: true, verified: true } });
  if (!habits.every((habit) => logs.some((log) => log.habitId === habit.id && log.verified))) return { complete: false, reason: "protocol_incomplete" };
  try { await prisma.lifeProtocolRun.create({ data: { day, habitKeys: required.map((name) => Object.entries(HABIT_KEYS).find(([label]) => label === name)?.[1] || name) } }); }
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
