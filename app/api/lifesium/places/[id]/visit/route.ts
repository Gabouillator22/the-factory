import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { awardXp } from "../../../../../../lib/lifesium/xp-engine";
import { startOfDay } from "../../../../../../lib/lifesium/clock";

export const dynamic = "force-dynamic";
function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (value: number) => value * Math.PI / 180;
  const dLat = rad(bLat-aLat), dLng = rad(bLng-aLng);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(aLat))*Math.cos(rad(bLat))*Math.sin(dLng/2)**2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export async function POST(request: Request, context: { params: { id: string } }) {
  const body = await request.json();
  const lat = Number(body.lat), lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return NextResponse.json({ error: "Location access is required to check in." }, { status: 400 });
  const prisma = getPrisma();
  const place = await prisma.lifePlace.findUnique({ where: { id: context.params.id } });
  if (!place) return NextResponse.json({ error: "Place not found." }, { status: 404 });
  if (distanceMeters(lat, lng, place.lat, place.lng) > 120) return NextResponse.json({ error: "Move within 120 metres of the place to check in." }, { status: 403 });
  const day = startOfDay();
  try {
    const result = await prisma.$transaction(async (tx) => {
      const visit = await tx.lifePlaceVisit.create({ data: { id: crypto.randomUUID(), placeId: place.id, day, lat, lng, verified: true } });
      const updated = await tx.lifePlace.update({ where: { id: place.id }, data: { visitedCount: { increment: 1 }, lastVisitedAt: new Date() } });
      return { visit, updated };
    });
    if (place.visitedCount === 0) await awardXp({ sourceType: "place_visit", sourceId: place.id, domain: "social", xpDelta: 10, pointsDelta: 5, verified: true, reason: `First map check-in: ${place.name}` });
    return NextResponse.json({ visited: true, alreadyVisitedToday: false, place: result.updated });
  } catch (error: any) {
    if (error?.code === "P2002") return NextResponse.json({ visited: true, alreadyVisitedToday: true, place });
    throw error;
  }
}
