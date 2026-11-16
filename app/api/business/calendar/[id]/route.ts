import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { googleCalendarConnected, googleCalendarFetch } from "../../../../../lib/google-calendar";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json(); const prisma = getPrisma();
  const event = await prisma.bizCalendarEvent.findUnique({ where: { id: params.id } });
  if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  if (event.source === "google" && !(await googleCalendarConnected())) return NextResponse.json({ error: "Reconnect Google Calendar before editing this event." }, { status: 409 });
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : event.title;
  const start = body.start ? new Date(body.start) : event.start; const end = body.end ? new Date(body.end) : event.end;
  if (!title || !Number.isFinite(+start) || (end && (!Number.isFinite(+end) || end <= start || +end - +start > 24 * 3600000))) return NextResponse.json({ error: "Enter valid event details." }, { status: 400 });
  if (event.source === "google" && event.externalId) {
    const selection = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof selection?.value === "string" ? selection.value : "primary";
    try { await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(event.externalId)}?sendUpdates=none`, { method: "PATCH", body: JSON.stringify({ summary: title, start: { dateTime: start.toISOString(), timeZone: "Asia/Bangkok" }, end: { dateTime: (end || new Date(+start + 3600000)).toISOString(), timeZone: "Asia/Bangkok" } }) }); }
    catch { return NextResponse.json({ error: "Google Calendar could not update the event." }, { status: 502 }); }
  }
  return NextResponse.json(await prisma.bizCalendarEvent.update({ where: { id: event.id }, data: { title, start, end, clientId: body.clientId === undefined ? event.clientId : body.clientId || null, taskId: body.taskId === undefined ? event.taskId : body.taskId || null } }));
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const prisma = getPrisma(); const event = await prisma.bizCalendarEvent.findUnique({ where: { id: params.id } });
  if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  if (event.source === "google" && event.externalId) {
    if (!(await googleCalendarConnected())) return NextResponse.json({ error: "Reconnect Google Calendar before deleting this event." }, { status: 409 });
    const selection = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof selection?.value === "string" ? selection.value : "primary";
    try { await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(event.externalId)}?sendUpdates=none`, { method: "DELETE" }); }
    catch { return NextResponse.json({ error: "Google Calendar could not delete the event." }, { status: 502 }); }
  }
  await prisma.bizCalendarEvent.delete({ where: { id: event.id } });
  return NextResponse.json({ deleted: true });
}
