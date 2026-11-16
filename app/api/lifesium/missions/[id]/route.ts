import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { awardXp } from "../../../../../lib/lifesium/xp-engine";
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json(); const prisma = getPrisma(); const mission = await prisma.lifeMission.findUnique({ where: { id: params.id } });
  if (!mission) return NextResponse.json({ error: "Mission not found" }, { status: 404 });
  if (body.action === "accept") return NextResponse.json(await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "active", acceptedAt: new Date() } }));
  if (body.action === "decline") return NextResponse.json(await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "declined" } }));
  if (body.action === "complete") { const verified = Boolean(body.captureId || mission.entityLink); const updated = await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "completed", verified, completedAt: new Date() } }); await awardXp({ sourceType: "mission", sourceId: mission.id, domain: mission.domain, xpDelta: verified ? mission.xpReward : Math.floor(mission.xpReward / 2), pointsDelta: verified ? mission.pointsReward : Math.floor(mission.pointsReward / 2), verified, reason: `Mission completed: ${mission.title}` }); await prisma.lifeCast.update({ where: { key: mission.giverKey }, data: { affinity: { increment: verified ? 1 : 0 } } }); return NextResponse.json(updated); }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
