import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { proposeMission } from "../../../../../lib/lifesium/missions";
import atlas from "../../../../../migration/data/lifesium-atlas-places.json";

export const dynamic = "force-dynamic";
const PTS: Record<string, number> = { C: 30, R: 75, E: 150, L: 400 };
type Entry = { missions?: { title: string; rarity: string }[] };

// Start a Game Bible atlas mission from its map pin. Rewards come from the Bible rarity table, never from the client.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const placeId = typeof body.placeId === "string" ? body.placeId : "";
  const title = typeof body.title === "string" ? body.title : "";
  const prisma = getPrisma();
  const place = await prisma.lifePlace.findUnique({ where: { id: placeId } });
  const entry = (atlas as unknown as Record<string, Entry>)[placeId.replace(/^atlas_/, "")];
  const spec = entry?.missions?.find((m) => m.title === title);
  if (!place || !spec) return NextResponse.json({ error: "This mission is not on the atlas." }, { status: 404 });
  const existing = await prisma.lifeMission.findFirst({ where: { placeId, title: spec.title, status: { in: ["proposed", "active"] } } });
  if (existing) return NextResponse.json(existing);
  const points = PTS[spec.rarity] || 30;
  const created = await proposeMission({
    giverKey: "questgiver", type: "side", domain: "exploration", proof: "photo", xp: points, points,
    title: spec.title.slice(0, 80), brief: `${spec.title}. Go to ${place.name} and capture a photo as proof. Reward: ${points} points.`,
    location: { lat: place.lat, lng: place.lng, label: place.name },
  } as Parameters<typeof proposeMission>[0]);
  const mission = await prisma.lifeMission.update({ where: { id: created.id }, data: { placeId, mapType: place.mapType, regionKey: place.regionKey, status: "active", acceptedAt: new Date() } });
  return NextResponse.json(mission, { status: 201 });
}
