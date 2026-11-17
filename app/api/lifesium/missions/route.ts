import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { ensureDailyMissions, expireMissions, MISSION_TYPES, missionArtFor, proposeMission } from "../../../../lib/lifesium/missions";
import { optimizedAssetUrl } from "../../../../lib/lifesium/images";
export const dynamic = "force-dynamic";
export async function GET(request: Request) { await expireMissions(); await ensureDailyMissions(); const status = new URL(request.url).searchParams.get("status"); const missions = await getPrisma().lifeMission.findMany({ where: status ? { status } : undefined, orderBy: { createdAt: "desc" } }); return NextResponse.json(missions.map((mission) => ({ ...mission, imageUrl: optimizedAssetUrl(mission.imageUrl || missionArtFor(mission.domain, mission.mapType)) }))); }
export async function POST(request: Request) {
  const body = await request.json();
  if (!body.giverKey || !body.domain || !MISSION_TYPES.includes(body.type)) return NextResponse.json({ error: "giverKey, domain and a supported mission type are required" }, { status: 400 });
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : undefined, brief = typeof body.brief === "string" ? body.brief.trim().slice(0, 400) : undefined;
  const proof = ["photo", "note", "none", "two_photos"].includes(body.proof) ? body.proof : "photo";
  const mission = await proposeMission({ giverKey: body.giverKey, domain: body.domain, type: body.type, proof, xp: 25, points: 10, title, brief });
  return NextResponse.json(mission, { status: 201 });
}
