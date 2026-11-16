import { NextResponse } from "next/server";
import { runLifesiumPulse } from "../../../../lib/lifesium/pulse";

export const dynamic = "force-dynamic";

// Lightweight foreground fallback. The pulse's stored 30-minute key makes concurrent
// clients and the authenticated scheduler idempotent with one another.
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get("client") !== "1") {
    return NextResponse.json({ error: "Use the authenticated cron endpoint." }, { status: 401 });
  }
  return NextResponse.json(await runLifesiumPulse());
}
