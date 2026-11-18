import { NextResponse } from "next/server";
import { dailyBundle, dayKey, validDayKey } from "../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const requestedDay = new URL(request.url).searchParams.get("day");
  const day = requestedDay || dayKey();
  if (!validDayKey(day)) return NextResponse.json({ error: "Use a valid Bangkok calendar day." }, { status: 400 });
  try { return NextResponse.json(await dailyBundle(day), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Today is unavailable." }, { status: 503 }); }
}
