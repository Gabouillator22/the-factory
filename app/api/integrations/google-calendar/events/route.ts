import { NextResponse } from "next/server";
import { googleCalendarFetch, googleCalendarConnected } from "../../../../../lib/google-calendar";
import { getPrisma } from "../../../../../lib/prisma";

export const dynamic = "force-dynamic";
function eventDate(value: any) { return value?.dateTime || (value?.date ? `${value.date}T00:00:00` : null); }
async function calendarId() { const row = await getPrisma().setting.findUnique({ where: { key: "google_calendar_selection" } }); return typeof row?.value === "string" ? row.value : "primary"; }
export async function GET(request: Request) {
  if (!(await googleCalendarConnected())) return NextResponse.json({ connected: false, events: [] });
  const url = new URL(request.url); const from = url.searchParams.get("from"); const to = url.searchParams.get("to");
  if (!from || !to || !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(to)) || Date.parse(to) <= Date.parse(from) || Date.parse(to) - Date.parse(from) > 93 * 86400000) return NextResponse.json({ error: "Choose a valid range up to 93 days." }, { status: 400 });
  try {
    const params = new URLSearchParams({ timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "2500" });
    const id = await calendarId(); const data = await googleCalendarFetch(`calendars/${encodeURIComponent(id)}/events?${params}`);
    return NextResponse.json({ connected: true, events: (data.items || []).filter((event: any) => event.status !== "cancelled").map((event: any) => ({ id: `gcal:${event.id}`, googleEventId: event.id, googleCalendarId: id, kind: "google", title: event.summary || "Untitled event", start: eventDate(event.start), end: eventDate(event.end), source: "google", editable: true, description: event.description || "", location: event.location || "" })) });
  } catch { return NextResponse.json({ error: "Could not load Google Calendar events." }, { status: 502 }); }
}
export async function POST(request: Request) {
  if (!(await googleCalendarConnected())) return NextResponse.json({ error: "Connect Google Calendar in Settings first." }, { status: 409 });
  const body = await request.json(); const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : ""; const start = Date.parse(body.start); const end = Date.parse(body.end);
  if (!title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 24 * 3600000) return NextResponse.json({ error: "Enter a title and a valid event under 24 hours." }, { status: 400 });
  const selected = await calendarId();
  try { const event = await googleCalendarFetch(`calendars/${encodeURIComponent(selected)}/events?sendUpdates=none`, { method: "POST", body: JSON.stringify({ summary: title, description: typeof body.description === "string" ? body.description.slice(0, 2000) : undefined, start: { dateTime: new Date(start).toISOString(), timeZone: "Asia/Bangkok" }, end: { dateTime: new Date(end).toISOString(), timeZone: "Asia/Bangkok" } }) }); return NextResponse.json({ id: event.id, title: event.summary, start: event.start?.dateTime, end: event.end?.dateTime, editable: true, source: "google" }, { status: 201 }); }
  catch { return NextResponse.json({ error: "Google Calendar could not create the event." }, { status: 502 }); }
}
