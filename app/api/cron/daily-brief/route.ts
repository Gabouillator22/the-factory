import { NextRequest, NextResponse } from "next/server";
import { cronError } from "../../../../lib/cron";
import { generateDailyBrief } from "../../../../lib/daily-brief";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const denied = await cronError(request);
  if (denied) return denied;
  return NextResponse.json(await generateDailyBrief("cron:daily-brief"));
}
