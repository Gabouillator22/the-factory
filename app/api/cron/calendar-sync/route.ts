import { NextResponse } from "next/server";
import ical from "node-ical";
import { cronError } from "../../../../lib/cron";
import { getPrisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const feed = process.env.GOOGLE_CALENDAR_ICS_URL;
  if (!feed) return NextResponse.json({ skipped: true, reason: "Google Calendar not connected" });
  try {
    const target = new URL(feed);
    if (target.protocol !== "https:") throw new Error("Calendar feed must use HTTPS");
    const response = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Calendar feed returned ${response.status}`);
    const body = await response.text();
    if (body.length > 5_000_000) throw new Error("Calendar feed too large");
    const parsed = ical.sync.parseICS(body);
    const from = new Date(Date.now() - 7 * 86400000);
    const until = new Date(Date.now() + 90 * 86400000);
    const prisma = getPrisma();
    let imported = 0;
    for (const item of Object.values(parsed)) {
      if (!item || item.type !== "VEVENT") continue;
      if (!item.start || !item.uid || item.status === "CANCELLED") continue;
      const starts = item.rrule ? item.rrule.between(from, until, true) : [item.start];
      for (const occurrence of starts) {
        const start = new Date(occurrence);
        if (start < from || start > until) continue;
        const key = start.toISOString();
        if (item.exdate?.[key] || item.exdate?.[key.slice(0, 10)]) continue;
        const override = item.recurrences?.[key] || item.recurrences?.[key.slice(0, 10)];
        if (override?.status === "CANCELLED") continue;
        const actualStart = override?.start ? new Date(String(override.start)) : start;
        const duration = item.end ? +new Date(item.end) - +new Date(item.start) : 3600000;
        const end = override?.end ? new Date(String(override.end)) : new Date(+actualStart + Math.max(duration, 0));
        const externalId = `${item.uid}:${key}`;
        const title = String(override?.summary || item.summary || "Untitled event");
        const existing = await prisma.bizCalendarEvent.findFirst({ where: { source: "google", externalId } });
        if (existing) await prisma.bizCalendarEvent.update({ where: { id: existing.id }, data: { title, start: actualStart, end } });
        else await prisma.bizCalendarEvent.create({ data: { title, start: actualStart, end, source: "google", externalId } });
        imported++;
      }
    }
    return NextResponse.json({ imported });
  } catch (error) {
    console.error("[calendar-sync]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Calendar sync failed" }, { status: 502 });
  }
}
