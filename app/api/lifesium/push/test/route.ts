import { NextResponse } from "next/server";
import { pushConfigured, sendPush } from "../../../../../lib/lifesium/push";

export const dynamic = "force-dynamic";
export async function POST() {
  if (!pushConfigured()) return NextResponse.json({ error: "Push is not configured (VAPID keys missing)." }, { status: 503 });
  const result = await sendPush({ title: "L.Y.F.E", body: "Notifications are live on this device.", url: "/today", tag: "lyfe-test" });
  return NextResponse.json(result);
}
