import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { proposeMission } from "../../../../lib/lifesium/missions";
import { optimizedAssetUrl } from "../../../../lib/lifesium/images";

export const dynamic = "force-dynamic";

export async function GET() {
  const templates = await getPrisma().lifeChallengeTemplate.findMany({ where: { active: true }, orderBy: [{ domain: "asc" }, { key: "asc" }] });
  return NextResponse.json(templates.map((template) => ({ id: template.id, key: template.key, title: template.titleSeed, description: template.description, giverKey: template.castKey, domain: template.domain, proof: template.proof, xp: template.xp, points: template.points, imageUrl: optimizedAssetUrl(String((template.conditions as Record<string, unknown>)?.image_url || "")) || null })));
}

export async function POST(request: Request) {
  const body = await request.json();
  const key = typeof body.key === "string" ? body.key : "";
  const template = await getPrisma().lifeChallengeTemplate.findUnique({ where: { key } });
  if (!template?.active) return NextResponse.json({ error: "That challenge is unavailable." }, { status: 404 });
  const conditions = template.conditions as Record<string, unknown>;
  const mission = await proposeMission({ giverKey: template.castKey, type: "challenge", domain: template.domain, challengeTemplateId: template.id, proof: template.proof, xp: template.xp, points: template.points, title: template.titleSeed, brief: template.description, imageUrl: typeof conditions?.image_url === "string" ? conditions.image_url : undefined });
  return NextResponse.json(mission, { status: 201 });
}
