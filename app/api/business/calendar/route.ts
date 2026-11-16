import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { googleCalendarFetch, googleCalendarConnected } from "../../../../lib/google-calendar";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const now = new Date();
  const from = url.searchParams.get("from") ? new Date(url.searchParams.get("from")!) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : new Date(now.getFullYear(), now.getMonth() + 1, 1);
  if (!Number.isFinite(+from) || !Number.isFinite(+to) || to <= from || +to - +from > 93 * 24 * 60 * 60 * 1000) return NextResponse.json({ error: "Choose a valid range of up to 93 days." }, { status: 400 });
  const prisma = getPrisma();
  const [events, tasks, missions, logs, habits, captures] = await Promise.all([
    prisma.bizCalendarEvent.findMany({ where: { start: { gte: from, lt: to } }, include: { client: true }, orderBy: { start: "asc" } }),
    prisma.bizTask.findMany({ where: { dueDate: { gte: from, lt: to }, status: { notIn: ["fait", "annule"] } }, select: { id: true, title: true, dueDate: true, clientId: true } }),
    prisma.lifeMission.findMany({ where: { expiresAt: { gte: from, lt: to }, status: { in: ["proposed", "active"] } }, select: { id: true, title: true, expiresAt: true } }),
    prisma.lifeHabitLog.findMany({ where: { day: { gte: from, lt: to } }, select: { id: true, habitId: true, day: true } }),
    prisma.lifeHabit.findMany({ select: { id: true, name: true } }),
    prisma.lifeCapture.findMany({ where: { takenAt: { gte: from, lt: to } }, select: { id: true, takenAt: true, kind: true } }),
  ]);
  const names = new Map(habits.map((habit) => [habit.id, habit.name]));
  let googleEvents: any[] = [];
  if (await googleCalendarConnected()) {
    try {
      const selection = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" } });
      const calendar = typeof selection?.value === "string" ? selection.value : "primary";
      const query = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "2500" });
      const remote = await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events?${query}`);
      googleEvents = (remote.items || []).filter((item: any) => item.status !== "cancelled").map((item: any) => ({ id: `google:${item.id}`, googleEventId: item.id, kind: "google", title: item.summary || "Untitled event", start: item.start?.dateTime || item.start?.date, end: item.end?.dateTime || item.end?.date, source: "google", editable: true }));
    } catch (error) { console.error("[calendar-google-read] Calendar API unavailable", error instanceof Error ? error.message : "unknown error"); }
  }
  const oauthConnected = await googleCalendarConnected();
  return NextResponse.json([
    ...googleEvents,
    ...events.filter((event) => !oauthConnected || event.source !== "google").map((event) => ({ id: `event:${event.id}`, kind: "business", title: event.title, start: event.start, end: event.end, source: event.source, clientName: event.client?.name || null, editable: event.source === "manuel" })),
    ...tasks.map((task) => ({ id: `task:${task.id}`, kind: task.dueDate && task.dueDate < now ? "overdue" : "task", title: task.title, start: task.dueDate, editable: false })),
    ...missions.map((mission) => ({ id: `mission:${mission.id}`, kind: "mission", title: mission.title, start: mission.expiresAt, editable: false })),
    ...logs.map((log) => ({ id: `habit:${log.id}`, kind: "habit", title: names.get(log.habitId) || "Habit completed", start: log.day, editable: false })),
    ...captures.map((capture) => ({ id: `capture:${capture.id}`, kind: "capture", title: `${capture.kind} capture`, start: capture.takenAt, editable: false })),
  ].sort((a, b) => +new Date(a.start || 0) - +new Date(b.start || 0)));
}
