import { NextResponse } from "next/server";
import { dailyBundle, dayKey, validDayKey } from "../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("date");
  const date = requested || dayKey();
  if (!validDayKey(date)) return NextResponse.json({ error: "Use a valid calendar date." }, { status: 400 });
  try { return NextResponse.json(await dailyBundle(date), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Daily board is unavailable." }, { status: 503 }); }
}
