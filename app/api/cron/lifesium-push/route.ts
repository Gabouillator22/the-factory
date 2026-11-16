import { NextResponse } from "next/server";
import { cronError } from "../../../../lib/cron";
import { deliverNewNotifications } from "../../../../lib/lifesium/push";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  return NextResponse.json(await deliverNewNotifications());
}
