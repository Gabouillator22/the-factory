import { NextResponse } from "next/server";
import bible from "../../../../../migration/data/lifesium-bible.json";
import { getPrisma } from "../../../../../lib/prisma";
import { dayKey, invalidateDailyBundle, validDayKey } from "../../../../../lib/lifesium/day-service";
import { MissingIdempotencyKey, runIdempotently } from "../../../../../lib/lifesium/idempotency";
import { awardXp } from "../../../../../lib/lifesium/xp-engine";

export const dynamic = "force-dynamic";
const addDays = (key: string, count: number) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10) + count)).toISOString().slice(0, 10);
const utcDate = (key: string) => new Date(`${key}T00:00:00.000Z`);
const isTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const workoutTypes = ["none", "heavy", "muay_thai", "swim", "run", "ride"];
const slots = ["morning", "midday", "afternoon", "evening"];
const isAcquisition = (value: string) => /acqui|outreach|prospect|lead|sales|client|proposal|dm\b|call/i.test(value);

export async function GET() {
  const today = dayKey(), tomorrow = addDays(today, 1), prisma = getPrisma();
  const todayDate = utcDate(today), tomorrowDate = utcDate(tomorrow), tomorrowEnd = new Date(tomorrowDate.getTime() + 86_400_000);
  const [unfinished, tasks, calendar, missions, savedActions, plan] = await Promise.all([
    prisma.lifeDayAction.findMany({ where: { day: todayDate, doneAt: null }, orderBy: { position: "asc" }, take: 5 }),
    prisma.bizTask.findMany({ where: { status: { in: ["a_faire", "en_cours", "bloque"] }, OR: [{ dueDate: null }, { dueDate: { lte: tomorrowEnd } }] }, orderBy: [{ priority: "desc" }, { dueDate: "asc" }], take: 30, select: { id: true, title: true, description: true, priority: true, dueDate: true, project: { select: { name: true } }, client: { select: { name: true } } } }),
    prisma.bizCalendarEvent.findMany({ where: { start: { gte: tomorrowDate, lt: tomorrowEnd } }, orderBy: { start: "asc" }, take: 30, select: { id: true, title: true, start: true, source: true } }),
    prisma.lifeStoryMission.findMany({ where: { status: { in: ["available", "active"] } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, titleSeed: true, description: true, points: true } }),
    prisma.lifeDayAction.findMany({ where: { day: tomorrowDate }, orderBy: { position: "asc" } }),
    prisma.lifeDayPlan.findUnique({ where: { day: tomorrowDate } }),
  ]);
  const selectedCalendar = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" }, select: { value: true } });
  let googleEvents: any[] = [];
  try {
    const { googleCalendarConnected, googleCalendarFetch } = await import("../../../../../lib/google-calendar");
    if (await googleCalendarConnected()) {
      const calendarId = typeof selectedCalendar?.value === "string" ? selectedCalendar.value : "primary";
      const result = await googleCalendarFetch(`calendars/${encodeURIComponent(calendarId)}/events?${new URLSearchParams({ timeMin: tomorrowDate.toISOString(), timeMax: tomorrowEnd.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "30" })}`);
      googleEvents = (result?.items || []).filter((event: any) => event.id && event.status !== "cancelled").map((event: any) => ({ id: `google:${event.id}`, title: event.summary || "Calendar event", source: "calendar", refId: `google:${event.id}`, kind: "calendar", detail: "Google Calendar", slot: "midday", plannedTime: (event.start?.dateTime || "").slice(11, 16) }));
    }
  } catch (error) { console.warn("[lifesium-plan] Google Calendar suggestions unavailable", error); }
  const suggestions = [
    ...unfinished.map((item) => ({ id: `carry:${item.id}`, title: item.title, source: item.source, refId: item.refId, kind: "unfinished", detail: "Carry forward from today", slot: item.slot || "morning", plannedTime: item.plannedTime?.toISOString().slice(11, 16) || "" })),
    ...tasks.sort((a, b) => Number(isAcquisition(b.title + " " + (b.description || ""))) - Number(isAcquisition(a.title + " " + (a.description || "")))).map((task) => ({ id: `business:${task.id}`, title: task.title, source: "business", refId: task.id, kind: "business", detail: [task.client?.name, task.project?.name, task.priority].filter(Boolean).join(" · "), slot: "morning", plannedTime: "" })),
    ...googleEvents,
    ...calendar.map((event) => ({ id: `calendar:${event.id}`, title: event.title, source: "calendar", refId: event.source === "google" ? `google:${event.id}` : `event:${event.id}`, kind: "calendar", detail: "Calendar event", slot: "midday", plannedTime: event.start.toISOString().slice(11, 16) })),
    ...missions.map((mission) => ({ id: `mission:${mission.id}`, title: mission.titleSeed, source: "mission", refId: mission.id, kind: "mission", detail: mission.description || `${mission.points} points`, slot: "afternoon", plannedTime: "" })),
    ...bible.daily_schedule.filter((item) => /outreach|deep work|day job/i.test(item.block)).map((item, index) => ({ id: `schedule:${index}`, title: item.block, source: "manual", refId: null, kind: "schedule", detail: item.time, slot: item.time.includes("19:") ? "evening" : "morning", plannedTime: /^\d{2}:\d{2}$/.test(item.time) ? item.time : "" })),
  ];
  return NextResponse.json({ date: tomorrow, suggestions, selected: savedActions.map((item) => ({ id: item.id, title: item.title, source: item.source, refId: item.refId, slot: item.slot || "morning", plannedTime: item.plannedTime?.toISOString().slice(11, 16) || "", isHard: item.isHard })), plan: plan ? { wakeTime: plan.wakeTime || "06:00", workoutType: plan.workoutType || "none", workoutTime: plan.workoutTime || "", mealPlanVariant: plan.mealPlanVariant || "current", clothesBagReady: plan.clothesBagReady } : { wakeTime: "06:00", workoutType: "none", workoutTime: "", mealPlanVariant: "current", clothesBagReady: false } });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  const keys = ["date", "items", "wakeTime", "workoutType", "workoutTime", "mealPlanVariant", "clothesBagReady"];
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !keys.includes(key))) return NextResponse.json({ error: "Invalid plan fields." }, { status: 400 });
  const today = dayKey(), tomorrow = addDays(today, 1), dateKey = body.date;
  if (!validDayKey(dateKey) || dateKey !== tomorrow) return NextResponse.json({ error: "Lock in tomorrow's plan only." }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 5) return NextResponse.json({ error: "Choose one to five actions." }, { status: 400 });
  if (body.items.some((item: any) => !item || typeof item !== "object" || Object.keys(item).some((key) => !["title", "source", "refId", "slot", "plannedTime", "isHard"].includes(key)) || typeof item.title !== "string" || !item.title.trim() || item.title.length > 160 || !["manual", "mission", "calendar", "business"].includes(item.source) || (item.refId != null && typeof item.refId !== "string") || !slots.includes(item.slot) || (item.plannedTime && !isTime(item.plannedTime)) || typeof item.isHard !== "boolean")) return NextResponse.json({ error: "Each action needs a title and a valid time slot." }, { status: 400 });
  if (body.items.filter((item: any) => item.isHard).length !== 1) return NextResponse.json({ error: "Choose exactly one hard one." }, { status: 400 });
  if (!isTime(body.wakeTime) || !workoutTypes.includes(body.workoutType) || (body.workoutTime !== "" && !isTime(body.workoutTime)) || typeof body.mealPlanVariant !== "string" || body.mealPlanVariant.length > 40 || typeof body.clothesBagReady !== "boolean") return NextResponse.json({ error: "Complete the body plan before locking it in." }, { status: 400 });

  const prisma = getPrisma(), date = utcDate(dateKey);
  const selectedCalendar = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" }, select: { value: true } });
  for (const item of body.items) {
    if (item.source === "mission" && (!item.refId || !(await prisma.lifeStoryMission.findUnique({ where: { id: item.refId }, select: { id: true } })))) return NextResponse.json({ error: "One of those missions is no longer available." }, { status: 400 });
    if (item.source === "business" && (!item.refId || !(await prisma.bizTask.findUnique({ where: { id: item.refId }, select: { id: true } })))) return NextResponse.json({ error: "One of those business tasks is no longer available." }, { status: 400 });
    if (item.source === "calendar" && !item.refId) return NextResponse.json({ error: "One of those calendar events is no longer available." }, { status: 400 });
    if (item.source === "calendar" && item.refId?.startsWith("google:")) {
      try {
        const { googleCalendarConnected, googleCalendarFetch } = await import("../../../../../lib/google-calendar");
        if (!(await googleCalendarConnected())) throw new Error("not connected");
        const calendarId = typeof selectedCalendar?.value === "string" ? selectedCalendar.value : "primary";
        await googleCalendarFetch(`calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(item.refId.slice(7))}`);
      } catch { return NextResponse.json({ error: "One of those Google Calendar events is no longer available." }, { status: 400 }); }
    } else if (item.source === "calendar" && item.refId && !(await prisma.bizCalendarEvent.findUnique({ where: { id: item.refId.replace(/^event:/, "") }, select: { id: true } }))) return NextResponse.json({ error: "One of those calendar events is no longer available." }, { status: 400 });
  }

  try {
    await runIdempotently(request, async (tx) => {
      await tx.lifeDayAction.deleteMany({ where: { day: date } });
      await tx.lifeDayAction.createMany({ data: body.items.map((item: any, index: number) => ({ id: crypto.randomUUID(), day: date, position: index + 1, title: item.title.trim(), source: item.source, refId: item.refId || null, slot: item.slot, plannedTime: item.plannedTime ? new Date(`1970-01-01T${item.plannedTime}:00.000Z`) : null, isHard: item.isHard })) });
      await tx.lifeDayPlan.upsert({ where: { day: date }, create: { day: date, plannedAt: new Date(), wakeTime: body.wakeTime, workoutType: body.workoutType, workoutTime: body.workoutTime || null, mealPlanVariant: body.mealPlanVariant, clothesBagReady: body.clothesBagReady }, update: { plannedAt: new Date(), wakeTime: body.wakeTime, workoutType: body.workoutType, workoutTime: body.workoutTime || null, mealPlanVariant: body.mealPlanVariant, clothesBagReady: body.clothesBagReady } });
      return { saved: true, date: dateKey };
    });
    const localHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    if (localHour < 21) {
      const reward = bible.earn_daily.find((mission) => mission.key === "plan_tomorrow");
      if (reward) await awardXp({ sourceType: "daily_plan", sourceId: today, domain: "mind", xpDelta: reward.pts, pointsDelta: reward.pts, verified: true, reason: "Locked tomorrow's plan before lights out" });
    }
    invalidateDailyBundle();
    return NextResponse.json({ saved: true, date: dateKey, actions: body.items.length });
  } catch (error) {
    if (error instanceof MissingIdempotencyKey) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
