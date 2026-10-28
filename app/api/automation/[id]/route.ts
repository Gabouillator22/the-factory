import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const automation = await getPrisma().automation.findUnique({ where: { id: params.id } });
  return automation ? NextResponse.json({ automation }) : NextResponse.json({ error: "Automation not found" }, { status: 404 });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const current = await getPrisma().automation.findUnique({ where: { id: params.id } });
  if (!current) return NextResponse.json({ error: "Automation not found" }, { status: 404 });
  const data: any = {};
  if (typeof body.name === "string") data.name = body.name.trim().slice(0, 120);
  if (typeof body.triggerType === "string") data.triggerType = body.triggerType;
  if (body.triggerConfig && typeof body.triggerConfig === "object") data.triggerConfig = body.triggerConfig;
  if (body.flow && typeof body.flow === "object" && Array.isArray(body.flow.nodes) && Array.isArray(body.flow.edges)) data.flow = body.flow;
  if (typeof body.followerGate === "boolean") data.followerGate = body.followerGate;
  if (["draft", "active", "paused", "archived"].includes(body.status)) {
    if (body.status === "active") {
      const flow = (body.flow || current.flow) as any;
      if (!Array.isArray(flow.nodes) || !flow.nodes.length) return NextResponse.json({ error: "Add at least one flow step before activation." }, { status: 400 });
    }
    data.status = body.status;
  }
  const automation = await getPrisma().automation.update({ where: { id: current.id }, data });
  return NextResponse.json({ automation, deliveryMode: process.env.META_DM_LIVE === "true" ? "live-enabled" : "simulator" });
}
