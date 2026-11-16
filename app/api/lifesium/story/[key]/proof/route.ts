import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { evaluateStoryMissions } from "../../../../../../lib/lifesium/story";

export async function POST(request: Request, { params }: { params: { key: string } }) {
  const body = await request.json();
  const prisma = getPrisma();
  const mission = await prisma.lifeStoryMission.findUnique({ where: { key: params.key } });
  if (!mission || mission.status !== "available") return NextResponse.json({ error: "This story mission is not available." }, { status: 404 });
  const rule = mission.completesWhen as Record<string, unknown>;
  const proof: Record<string, unknown> = mission.proofData && typeof mission.proofData === "object" ? mission.proofData as Record<string, unknown> : {};
  if (rule.manual_note === true) {
    if (typeof body.note !== "string" || body.note.trim().length < 12 || body.note.length > 1000) return NextResponse.json({ error: "Add a note of at least 12 characters (up to 1,000)." }, { status: 400 });
    proof.note = body.note.trim();
  } else if (typeof rule.two_photos_gap_hours === "number") {
    if (typeof body.captureStartId !== "string" || typeof body.captureEndId !== "string") return NextResponse.json({ error: "Choose the start and end captures." }, { status: 400 });
    proof.captureStartId = body.captureStartId; proof.captureEndId = body.captureEndId;
  } else if (rule.body_metric === true || typeof rule.goal_metric === "string") {
    const metric = rule.goal_metric === "body_fat_pct" ? "body_fat_pct" : rule.goal_metric === "total_balance_cents" ? "total_balance_cents" : rule.goal_metric === "weight_kg" ? "weight_kg" : null;
    const bodyMetric = rule.body_metric === true ? "body_fat_pct" : null;
    const key = metric || bodyMetric;
    if (!key || !Number.isFinite(Number(body.value)) || Number(body.value) < 0) return NextResponse.json({ error: "Enter a valid non-negative measurement." }, { status: 400 });
    proof[key] = Number(body.value);
  } else return NextResponse.json({ error: "This mission is completed from verified activity data." }, { status: 400 });
  await prisma.lifeStoryMission.update({ where: { id: mission.id }, data: { proofData: proof as any } });
  const result = await evaluateStoryMissions();
  return NextResponse.json({ saved: true, completed: result.completed.includes(mission.key), chapter: result.chapter });
}
