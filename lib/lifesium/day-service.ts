import bible from "../../migration/data/lifesium-bible.json";
import { getPrisma } from "../prisma";
import { dayExecuted, programAverage, programDay, tierFor, countingStreak } from "./day-executed";

const TZ = "Asia/Bangkok";
const utcDate = (key: string) => new Date(`${key}T00:00:00.000Z`);
const addDays = (key: string, amount: number) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10) + amount)).toISOString().slice(0, 10);
export function dayKey(date = new Date()) { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date); }
export function validDayKey(value: unknown): value is string { return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(+utcDate(value)) && utcDate(value).toISOString().slice(0, 10) === value; }

type BundleCache = { until: number; value: any };
const bundleCache = new Map<string, BundleCache>();
export function invalidateDailyBundle(day?: string) {
  if (day) bundleCache.delete(day);
  else bundleCache.clear();
}

export async function recalculateDay(day: string) {
  invalidateDailyBundle(day);
  const prisma = getPrisma();
  const date = utcDate(day);
  const [plan, steps, logs, actions, score] = await Promise.all([
    prisma.lifeDayPlan.findUnique({ where: { day: date } }),
    prisma.lifeMorningStep.findMany({ where: { active: true }, orderBy: { sort: "asc" } }),
    prisma.lifeMorningLog.findMany({ where: { day: date }, select: { stepId: true } }),
    prisma.lifeDayAction.findMany({ where: { day: date }, orderBy: { position: "asc" } }),
    prisma.lifeDayScore.findUnique({ where: { day: date } }),
  ]);
  const current = dayExecuted({
    body: { done: 0, total: 3 },
    morning: { done: logs.length, total: steps.length },
    actions: { done: actions.filter((item) => item.doneAt).length, total: actions.length },
  });
  if (!score?.closedAt) await prisma.lifeDayScore.upsert({ where: { day: date }, create: { day: date, pct: current.pct, counts: current.counts, parts: current.parts }, update: { pct: current.pct, counts: current.counts, parts: current.parts } });
  const persisted = score?.closedAt ? score : null;
  return {
    date: day, pct: persisted?.pct ?? current.pct, counts: persisted?.counts ?? current.counts,
    parts: (persisted?.parts as Record<string, number> | undefined) ?? current.parts,
    closed: Boolean(persisted?.closedAt),
    goalsRead: Boolean(plan?.goalsReadAt),
    morning: steps.map((step) => ({ id: step.id, label: step.label, why: step.why, hard: step.hard, icon: step.icon, done: logs.some((log) => log.stepId === step.id) })),
    five: actions.map((item) => ({ id: item.id, position: item.position, title: item.title, source: item.source, refId: item.refId, done: Boolean(item.doneAt) })),
    countsDetail: { body: { done: 0, total: 3 }, morning: { done: logs.length, total: steps.length }, actions: { done: actions.filter((item) => item.doneAt).length, total: actions.length } },
  };
}

async function buildDailyBundle(selectedDay: string) {
  const prisma = getPrisma();
  const activeProgram = await prisma.lifeProgram.findFirst({ where: { status: "active" }, orderBy: { createdAt: "asc" } });
  if (!activeProgram) throw new Error("Daily program is not initialized. Run migration/add-lifesium-daily-execution.js.");
  const programStart = activeProgram.startDay.toISOString().slice(0, 10);
  const programEnd = addDays(programStart, activeProgram.lengthDays - 1);
  const nowKey = dayKey();
  const weekStart = addDays(selectedDay, -new Date(`${selectedDay}T00:00:00Z`).getUTCDay());
  const weekEnd = addDays(weekStart, 7);
  const rangeStart = new Date(`${weekStart}T00:00:00+07:00`);
  const rangeEnd = new Date(`${weekEnd}T00:00:00+07:00`);
  const [state, directions, programScores, weekScores, missions, calendarRows, cast, rivalEvents, captures, xpEvents, setupRow, calendarSelection, character] = await Promise.all([
    recalculateDay(selectedDay),
    prisma.lifeDirection.findMany(),
    prisma.lifeDayScore.findMany({ where: { day: { gte: utcDate(programStart), lte: utcDate(selectedDay) } }, orderBy: { day: "asc" } }),
    prisma.lifeDayScore.findMany({ where: { day: { gte: utcDate(weekStart), lt: utcDate(weekEnd) } } }),
    prisma.lifeStoryMission.findMany({ where: { status: { in: ["available", "active"] } }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, titleSeed: true, description: true, giverKey: true, status: true, points: true, xp: true } }),
    prisma.bizCalendarEvent.findMany({ where: { start: { gte: rangeStart, lt: rangeEnd } }, orderBy: { start: "asc" }, take: 40, select: { id: true, title: true, start: true, end: true, source: true } }),
    prisma.lifeCast.findMany({ where: { circle: "rival", active: true }, select: { key: true, name: true, portraitUrl: true } }),
    prisma.lifeRivalEvent.findMany({ where: { createdAt: { gte: rangeStart, lt: rangeEnd } }, orderBy: { createdAt: "desc" } }),
    prisma.lifeCapture.findMany({ where: { dailyProof: true, takenAt: { gte: new Date(`${programStart}T00:00:00+07:00`), lt: new Date(`${addDays(programEnd, 1)}T00:00:00+07:00`) } }, select: { id: true, takenAt: true, imageUrl: true } }),
    prisma.lifeXpEvent.findMany({ where: { createdAt: { gte: new Date(`${addDays(nowKey, -29)}T00:00:00+07:00`) }, xpDelta: { gt: 0 } }, select: { createdAt: true, xpDelta: true } }),
    prisma.setting.findUnique({ where: { key: "lifesium_daily_setup_complete" }, select: { value: true } }),
    prisma.setting.findUnique({ where: { key: "google_calendar_selection" }, select: { value: true } }),
    prisma.lifeCharacter.findFirst({ select: { rankTitle: true } }),
  ]);
  const gameDay = programDay(selectedDay, programStart, programEnd);
  const elapsed = selectedDay < programStart ? 0 : Math.min(activeProgram.lengthDays, gameDay.day);
  const scoreByDay = new Map(programScores.map((row) => [row.day.toISOString().slice(0, 10), row.pct]));
  const programPcts = Array.from({ length: activeProgram.lengthDays }, (_, index) => scoreByDay.get(addDays(programStart, index)) || 0);
  const average = programAverage(programPcts, elapsed);
  const streakRows = programScores.map((row) => ({ day: row.day.toISOString().slice(0, 10), counts: row.counts }));
  const week = Array.from({ length: 7 }, (_, index) => {
    const key = addDays(weekStart, index);
    const row = weekScores.find((item) => item.day.toISOString().slice(0, 10) === key);
    return { day: key, pct: row?.pct || 0, counts: Boolean(row?.counts) };
  });
  const proofByDay = new Map(captures.map((row) => [dayKey(row.takenAt), row]));
  const proof = Array.from({ length: activeProgram.lengthDays }, (_, index) => {
    const key = addDays(programStart, index), capture = proofByDay.get(key);
    return { day: key, captureId: capture?.id || null, imageUrl: capture?.imageUrl || null };
  });
  const dailyHistory = Array.from({ length: 30 }, (_, index) => {
    const key = addDays(selectedDay, index - 29);
    const pct = scoreByDay.get(key) || 0;
    const window = Array.from({ length: 7 }, (_, offset) => scoreByDay.get(addDays(key, offset - 6)) || 0);
    return { day: key, pct, average7: Math.round(window.reduce((sum, value) => sum + value, 0) / 7) };
  });
  const xpByDay = new Map<string, number>();
  for (const event of xpEvents) { const key = dayKey(event.createdAt); xpByDay.set(key, (xpByDay.get(key) || 0) + event.xpDelta); }
  const xp30 = Array.from({ length: 30 }, (_, index) => { const key = addDays(selectedDay, index - 29); return { day: key, xp: xpByDay.get(key) || 0 }; });
  const directionByCampaign = new Map(directions.map((item) => [item.campaignKey, item.line]));
  const oldSelf = Math.round(programScores.filter((row) => row.day < utcDate(weekStart) && row.day >= utcDate(addDays(weekStart, -7))).reduce((sum, row) => sum + row.pct, 0) / 7);
  const rivalRows = [
    { key: "old_self", name: "The Old Self", portraitUrl: null, weekPoints: oldSelf, note: "Last week's daily execution average" },
    ...cast.filter((person) => ["market", "environment"].includes(person.key)).map((person) => ({ key: person.key, name: person.name, portraitUrl: person.portraitUrl, weekPoints: rivalEvents.filter((event) => event.rivalKey === person.key).reduce((sum, event) => sum + event.points, 0), note: rivalEvents.find((event) => event.rivalKey === person.key)?.reasonKey || "No move this week" })),
  ];
  const directionsPayload = bible.campaigns.map((campaign) => ({ key: campaign.key, name: campaign.name, line: directionByCampaign.get(campaign.key) || "" }));
  const calendar = calendarRows.map((event) => ({ id: `event:${event.id}`, title: event.title, start: event.start.toISOString(), source: "calendar" }));
  try {
    const { googleCalendarConnected, googleCalendarFetch } = await import("../google-calendar");
    if (await googleCalendarConnected()) {
      const query = new URLSearchParams({ timeMin: rangeStart.toISOString(), timeMax: rangeEnd.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "100" });
      const selectedCalendar = typeof calendarSelection?.value === "string" ? calendarSelection.value : "primary";
      const remote = await Promise.race([googleCalendarFetch(`calendars/${encodeURIComponent(selectedCalendar)}/events?${query}`), new Promise<null>((resolve) => setTimeout(() => resolve(null), 550))]);
      for (const event of (remote as any)?.items || []) if (event.status !== "cancelled") calendar.push({ id: `google:${event.id}`, title: event.summary || "Calendar event", start: event.start?.dateTime || event.start?.date, source: "google" });
    }
  } catch { /* Calendar remains optional; Today stays available while Google is disconnected. */ }
  calendar.sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const streak = countingStreak(streakRows, nowKey);
  const actionsDone = state.countsDetail.actions.done;
  const actionsTotal = state.countsDetail.actions.total;
  const morningDone = state.countsDetail.morning.done;
  const morningTotal = state.countsDetail.morning.total;
  return {
    setupComplete: setupRow?.value === "true",
    rankTitle: character?.rankTitle || "Rookie",
    weekAverage: Math.round(dailyHistory.slice(-7).reduce((sum, row) => sum + row.pct, 0) / Math.max(1, dailyHistory.slice(-7).length)),
    program: { day: gameDay.day, total: activeProgram.lengthDays, start: programStart, end: programEnd, average, tier: tierFor(average), elapsed },
    ...state,
    streak,
    directions: directionsPayload,
    week,
    proof,
    dailyHistory,
    xp30,
    missions: missions.map((mission) => ({ id: mission.id, title: mission.titleSeed, brief: mission.description, giver: mission.giverKey, status: mission.status, points: mission.points, xp: mission.xp })),
    calendar,
    rivals: rivalRows.map((row) => ({ ...row, points: row.weekPoints })),
    left: Math.max(0, actionsTotal - actionsDone) + Math.max(0, morningTotal - morningDone) + Math.max(0, (state.countsDetail.body?.total || 0) - (state.countsDetail.body?.done || 0)),
    generatedAt: new Date().toISOString(),
  };
}

export async function dailyBundle(selectedDay: string) {
  const cached = bundleCache.get(selectedDay);
  if (cached && cached.until > Date.now()) return cached.value;
  const value = await buildDailyBundle(selectedDay);
  bundleCache.set(selectedDay, { value, until: Date.now() + 8_000 });
  return value;
}

export async function saveProvisionalScore(day: string) { return recalculateDay(day); }
