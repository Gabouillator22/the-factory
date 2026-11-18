import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { dayKey, recalculateDay, validDayKey } from "../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
type Item = { title: string; source: "manual" | "mission" | "calendar"; refId?: string | null };
export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !["date", "items"].includes(key))) return NextResponse.json({ error: "Send only a date and a list of actions." }, { status: 400 });
  const dateKey = body.date;
  const today = dayKey(), tomorrow = new Date(`${today}T00:00:00+07:00`); tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(tomorrow);
  if (!validDayKey(dateKey) || ![today, tomorrowKey].includes(dateKey)) return NextResponse.json({ error: "Plan only today or tomorrow." }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 5) return NextResponse.json({ error: "Choose between one and five actions." }, { status: 400 });
  const items = body.items as Item[];
  if (items.some((item) => !item || typeof item !== "object" || Object.keys(item).some((key) => !["title", "source", "refId"].includes(key)) || typeof item.title !== "string" || !item.title.trim() || item.title.trim().length > 160 || !["manual", "mission", "calendar"].includes(item.source) || (item.refId != null && (typeof item.refId !== "string" || item.refId.length > 180)))) return NextResponse.json({ error: "Each action needs a title and a valid source." }, { status: 400 });
  const date = new Date(`${dateKey}T00:00:00.000Z`), prisma = getPrisma();
  for (const item of items) {
    if (item.source === "mission" && (!item.refId || !(await prisma.lifeStoryMission.findUnique({ where: { id: item.refId }, select: { id: true } })))) return NextResponse.json({ error: "Choose a mission that exists in L.Y.F.E." }, { status: 400 });
    if (item.source === "calendar" && !item.refId) return NextResponse.json({ error: "Choose a calendar event available in this app." }, { status: 400 });
    if (item.source === "calendar" && item.refId?.startsWith("google:")) {
      try {
        const { googleCalendarConnected, googleCalendarFetch } = await import("../../../../../lib/google-calendar");
        if (!(await googleCalendarConnected())) throw new Error("not connected");
        const eventId = item.refId.slice("google:".length);
        const row = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" } });
        const calendarId = typeof row?.value === "string" ? row.value : "primary";
        await googleCalendarFetch(`calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`);
      } catch { return NextResponse.json({ error: "That Google Calendar event is no longer available." }, { status: 400 }); }
    } else if (item.source === "calendar" && item.refId && !(await prisma.bizCalendarEvent.findUnique({ where: { id: item.refId.replace(/^event:/, "") }, select: { id: true } }))) return NextResponse.json({ error: "Choose a calendar event available in this app." }, { status: 400 });
  }
  const previous = await prisma.lifeDayAction.findMany({ where: { day: date } });
  const data = items.map((item, index) => {
    const match = previous.find((old) => old.title === item.title.trim() && old.source === item.source && old.refId === (item.refId || null));
    return { id: match?.id || crypto.randomUUID(), day: date, position: index + 1, title: item.title.trim(), source: item.source, refId: item.refId || null, doneAt: match?.doneAt || null };
  });
  await prisma.$transaction(async (tx) => {
    await tx.lifeDayAction.deleteMany({ where: { day: date } });
    await tx.lifeDayAction.createMany({ data });
    await tx.lifeDayPlan.upsert({ where: { day: date }, create: { day: date, plannedAt: new Date() }, update: { plannedAt: new Date() } });
  });
  const result = dateKey === today ? await recalculateDay(today) : null;
  return NextResponse.json({ day: result, savedDate: dateKey, count: data.length });
}
