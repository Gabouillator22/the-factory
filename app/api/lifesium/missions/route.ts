import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { ensureDailyMissions, expireMissions, proposeMission } from "../../../../lib/lifesium/missions";
export const dynamic = "force-dynamic";
export async function GET() { await expireMissions(); await ensureDailyMissions(); const missions = await getPrisma().lifeMission.findMany({ orderBy: { createdAt: "desc" } }); return NextResponse.json(missions); }
export async function POST(request: Request) {
  const body = await request.json();
  if (!body.giverKey || !body.domain || !body.type) return NextResponse.json({ error: "giverKey, domain and type are required" }, { status: 400 });
  const mission = await proposeMission({ giverKey: body.giverKey, domain: body.domain, type: body.type, proof: body.proof || "none", xp: 25, points: 10, title: body.title, brief: body.brief });
  return NextResponse.json(mission, { status: 201 });
}
