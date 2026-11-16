import { NextResponse } from "next/server";
import { googleCalendarFetch, googleCalendarConnected } from "../../../../../../lib/google-calendar";
import { getPrisma } from "../../../../../../lib/prisma";

export async function PATCH(request: Request, { params }: { params: { eventId: string } }) {
  if (!(await googleCalendarConnected())) return NextResponse.json({ error: "Google Calendar is not connected." }, { status: 409 });
  const id = decodeURIComponent(params.eventId); if (!/^[a-zA-Z0-9_-]{5,200}$/.test(id)) return NextResponse.json({ error: "Invalid event id." }, { status: 400 });
  const body = await request.json(); const update: any = {};
  if (typeof body.title === "string" && body.title.trim()) update.summary = body.title.trim().slice(0, 200);
  if (body.start || body.end) { const start = Date.parse(body.start); const end = Date.parse(body.end); if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 24 * 3600000) return NextResponse.json({ error: "Enter a valid event time under 24 hours." }, { status: 400 }); update.start = { dateTime: new Date(start).toISOString(), timeZone: "Asia/Bangkok" }; update.end = { dateTime: new Date(end).toISOString(), timeZone: "Asia/Bangkok" }; }
  if (!Object.keys(update).length) return NextResponse.json({ error: "No editable changes provided." }, { status: 400 });
  const row = await getPrisma().setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof row?.value === "string" ? row.value : "primary";
  try { const event = await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: "PATCH", body: JSON.stringify(update) }); return NextResponse.json({ id: event.id, title: event.summary, start: event.start?.dateTime, end: event.end?.dateTime, editable: true, source: "google" }); }
  catch { return NextResponse.json({ error: "Google Calendar could not update the event." }, { status: 502 }); }
}
export async function DELETE(_request: Request, { params }: { params: { eventId: string } }) {
  if (!(await googleCalendarConnected())) return NextResponse.json({ error: "Google Calendar is not connected." }, { status: 409 });
  const id = decodeURIComponent(params.eventId); if (!/^[a-zA-Z0-9_-]{5,200}$/.test(id)) return NextResponse.json({ error: "Invalid event id." }, { status: 400 });
  const row = await getPrisma().setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof row?.value === "string" ? row.value : "primary";
  try { await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: "DELETE" }); return NextResponse.json({ deleted: true }); }
  catch { return NextResponse.json({ error: "Google Calendar could not delete the event." }, { status: 502 }); }
}
