import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { googleCalendarConnected } from "../../../../lib/google-calendar";

export const dynamic = "force-dynamic";
export async function GET() {
  const connected = await googleCalendarConnected();
  if (!connected) return NextResponse.json({ connected: false, calendars: [] });
  try {
    const { googleCalendarFetch } = await import("../../../../lib/google-calendar");
    const result = await googleCalendarFetch("users/me/calendarList?minAccessRole=writer&maxResults=100");
    const calendars = (result.items || []).map((item: any) => ({ id: item.id, summary: item.summary, primary: Boolean(item.primary), accessRole: item.accessRole }));
    const selection = await getPrisma().setting.findUnique({ where: { key: "google_calendar_selection" } });
    return NextResponse.json({ connected: true, calendars, selectedCalendarId: selection?.value || "primary" });
  } catch {
    return NextResponse.json({ connected: true, calendars: [], error: "Calendar connection needs attention. Reconnect from Settings." }, { status: 503 });
  }
}
export async function DELETE() {
  await getPrisma().setting.deleteMany({ where: { key: { in: ["google_calendar_oauth", "google_calendar_selection"] } } });
  return NextResponse.json({ connected: false });
}
export async function PATCH(request: Request) {
  const body = await request.json();
  const calendarId = typeof body.calendarId === "string" ? body.calendarId.slice(0, 300) : "";
  if (!calendarId) return NextResponse.json({ error: "Choose a calendar." }, { status: 400 });
  if (!(await googleCalendarConnected())) return NextResponse.json({ error: "Connect Google Calendar first." }, { status: 409 });
  const { googleCalendarFetch } = await import("../../../../lib/google-calendar");
  const result = await googleCalendarFetch("users/me/calendarList?minAccessRole=writer&maxResults=100");
  if (!(result.items || []).some((item: any) => item.id === calendarId && ["writer", "owner"].includes(item.accessRole))) return NextResponse.json({ error: "That calendar is not writable by this account." }, { status: 403 });
  await getPrisma().setting.upsert({ where: { key: "google_calendar_selection" }, create: { key: "google_calendar_selection", value: calendarId }, update: { value: calendarId } });
  return NextResponse.json({ selectedCalendarId: calendarId });
}
