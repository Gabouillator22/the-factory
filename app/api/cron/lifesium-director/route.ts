import { NextResponse } from "next/server";
import { cronError } from "../../../../lib/cron";
import { ensureDailyMissions } from "../../../../lib/lifesium/missions";
import { ensureDailyChatter } from "../../../../lib/lifesium/chatter";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const [missions, chatter] = await Promise.all([ensureDailyMissions(), ensureDailyChatter()]);
  return NextResponse.json({ missions, chatter });
}
