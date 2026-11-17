import { NextResponse } from "next/server";
import { GET as getMissions } from "../missions/route";
import { GET as getCast } from "../cast/route";
import { GET as getHud } from "../hud/route";
import { GET as getHabits } from "../habits/route";
import { GET as getRivals } from "../rivals/route";
import { GET as getActivity } from "../activity/route";
import { GET as getChatter } from "../chatter/route";
import { GET as getConditions } from "../conditions/route";
import { GET as getBusiness } from "../../business/route";
import { GET as getCalendar } from "../../business/calendar/route";
import { GET as getContent } from "../../content/week/route";

export const dynamic = "force-dynamic";
const DEADLINE_MS = 1500;

async function json(response: Promise<Response>, fallback: unknown) {
  try {
    const value = await Promise.race([
      response.then(async (result) => result.ok ? result.json() : fallback),
      new Promise<unknown>((resolve) => setTimeout(() => resolve(fallback), DEADLINE_MS)),
    ]);
    return value;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request) {
  const base = new URL(request.url).origin;
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const from = new Date(`${day}T00:00:00+07:00`);
  const to = new Date(from.getTime() + 7 * 86_400_000);
  const [missions, cast, hud, habits, business, calendar, rivals, activity, content, chatter, conditions] = await Promise.all([
    json(getMissions(new Request(`${base}/api/lifesium/missions?status=proposed`)), []),
    json(getCast(), []),
    json(getHud(), null),
    json(getHabits(), []),
    json(getBusiness(new Request(`${base}/api/business`)), null),
    json(getCalendar(new Request(`${base}/api/business/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`)), []),
    json(getRivals(), null),
    json(getActivity(new Request(`${base}/api/lifesium/activity?days=30`)), []),
    json(getContent(), null),
    json(getChatter(), []),
    json(getConditions(), null),
  ]);
  return NextResponse.json({ generatedAt: new Date().toISOString(), missions, cast, hud, habits, business, calendar, rivals, activity, content, chatter, conditions }, {
    headers: { "Cache-Control": "private, max-age=15, stale-while-revalidate=60" },
  });
}
