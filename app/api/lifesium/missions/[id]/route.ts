import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { awardXp } from "../../../../../lib/lifesium/xp-engine";
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json(); const prisma = getPrisma(); const mission = await prisma.lifeMission.findUnique({ where: { id: params.id } });
  if (!mission) return NextResponse.json({ error: "Mission not found" }, { status: 404 });
  if (body.action === "accept") return NextResponse.json(await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "active", acceptedAt: new Date() } }));
  if (body.action === "decline") return NextResponse.json(await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "declined" } }));
  if (body.action === "assign_place") {
    if (typeof body.placeId !== "string") return NextResponse.json({ error: "Choose a saved place." }, { status: 400 });
    const place = await prisma.lifePlace.findUnique({ where: { id: body.placeId } });
    if (!place) return NextResponse.json({ error: "Place not found." }, { status: 404 });
    if (mission.mapType && mission.mapType !== place.mapType) return NextResponse.json({ error: `Choose a ${mission.mapType.replaceAll("_", " ")} location.` }, { status: 400 });
    return NextResponse.json(await prisma.lifeMission.update({ where: { id: mission.id }, data: { placeId: place.id, mapType: place.mapType, regionKey: place.regionKey, location: { lat: place.lat, lng: place.lng, label: place.name } } }));
  }
  if (body.action === "complete") {
    if (mission.status !== "active") return NextResponse.json({ error: "Accept this mission before completing it." }, { status: 409 });
    const proofNote = typeof body.proofNote === "string" ? body.proofNote.trim().slice(0, 500) : "";
    const verified = Boolean(body.captureId || mission.entityLink || proofNote);
    if (!verified) return NextResponse.json({ error: "Add a proof note or attach a capture before completing this mission." }, { status: 400 });
    const updated = await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "completed", verified, completedAt: new Date(), entityLink: mission.entityLink || (proofNote ? `proof:${proofNote}` : null) } });
    await awardXp({ sourceType: "mission", sourceId: mission.id, domain: mission.domain, xpDelta: mission.xpReward, pointsDelta: mission.pointsReward, verified: true, reason: `Mission completed with proof: ${mission.title}` });
    await prisma.lifeCast.update({ where: { key: mission.giverKey }, data: { affinity: { increment: 1 } } });
    return NextResponse.json(updated);
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
