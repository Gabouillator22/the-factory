import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../../lib/prisma";
import { invalidateDailyBundle } from "../../../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function PATCH(request: Request, { params }: { params: { stepId: string } }) {
  const body = await request.json().catch(() => null);
  const allowed = ["label", "why", "hard", "sort", "active"];
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length || Object.keys(body).some((key) => !allowed.includes(key))) return NextResponse.json({ error: "Invalid morning-step settings." }, { status: 400 });
  const data: Record<string, unknown> = {};
  if (body.label !== undefined) { if (typeof body.label !== "string" || !body.label.trim() || body.label.length > 80) return NextResponse.json({ error: "Step names must be 1–80 characters." }, { status: 400 }); data.label = body.label.trim(); }
  if (body.why !== undefined) { if (body.why !== null && (typeof body.why !== "string" || body.why.length > 220)) return NextResponse.json({ error: "A why can be up to 220 characters." }, { status: 400 }); data.why = typeof body.why === "string" ? body.why.trim() || null : null; }
  if (body.hard !== undefined) { if (typeof body.hard !== "boolean") return NextResponse.json({ error: "Hard must be true or false." }, { status: 400 }); data.hard = body.hard; }
  if (body.sort !== undefined) { if (!Number.isInteger(body.sort) || body.sort < 0 || body.sort > 20) return NextResponse.json({ error: "Choose a valid order." }, { status: 400 }); data.sort = body.sort; }
  if (body.active !== undefined) { if (typeof body.active !== "boolean") return NextResponse.json({ error: "Active must be true or false." }, { status: 400 }); data.active = body.active; }
  try { const step = await getPrisma().lifeMorningStep.update({ where: { id: params.stepId }, data: data as any }); invalidateDailyBundle(); return NextResponse.json({ step: { id: step.id, label: step.label, why: step.why, hard: step.hard, sort: step.sort, active: step.active } }); }
  catch { return NextResponse.json({ error: "Morning step not found." }, { status: 404 }); }
}
