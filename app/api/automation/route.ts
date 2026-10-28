import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  const automations = await getPrisma().automation.findMany({ where: status ? { status } : {}, orderBy: { updatedAt: "desc" }, take: 100 });
  return NextResponse.json({ automations, liveDelivery: process.env.META_DM_LIVE === "true" });
}

export async function POST(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const name = String(body.name || "").trim(); const triggerType = String(body.triggerType || "keyword").trim();
  if (!name || name.length > 120 || !triggerType) return NextResponse.json({ error: "A name and trigger are required." }, { status: 400 });
  const automation = await getPrisma().automation.create({ data: { id: randomUUID(), name, channel: String(body.channel || "instagram"), triggerType, triggerConfig: body.triggerConfig || {}, flow: body.flow || { nodes: [], edges: [] }, status: "draft", followerGate: Boolean(body.followerGate) } });
  return NextResponse.json({ automation }, { status: 201 });
}
