import { usableCapture } from "../../../../../lib/lifesium/vision";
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
    let verified = false, captureRow: any = null;
    if (body.captureId) {
      const usable = await usableCapture(body.captureId, { missionId: mission.id });
      if (!usable.ok) return NextResponse.json({ error: usable.error }, { status: usable.status });
      verified = true; captureRow = usable.capture;
    } else if (!proofNote) return NextResponse.json({ error: "Take a proof photo, or add a note for half XP." }, { status: 400 });
    const xp = verified ? mission.xpReward : Math.floor(mission.xpReward / 2);
    const points = verified ? mission.pointsReward : Math.floor(mission.pointsReward / 2);
    const updated = await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "completed", verified, completedAt: new Date(), entityLink: mission.entityLink || (!verified && proofNote ? `proof:${proofNote}` : null) } });
    if (captureRow) await prisma.lifeCapture.update({ where: { id: captureRow.id }, data: { usedFor: [{ type: "mission", id: mission.id }] } });
    await awardXp({ sourceType: "mission", sourceId: mission.id, domain: mission.domain, xpDelta: xp, pointsDelta: points, verified, reason: `${verified ? "Mission completed with a verified photo" : "Mission completed with a note (half reward)"}: ${mission.title}` });
    if (verified) await prisma.lifeCast.update({ where: { key: mission.giverKey }, data: { affinity: { increment: 1 } } }).catch(() => null);
    return NextResponse.json(updated);
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
