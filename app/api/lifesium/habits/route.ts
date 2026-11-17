import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { today } from "../../../../lib/lifesium/clock";
import { computeStreak } from "../../../../lib/lifesium/streaks";
export const dynamic = "force-dynamic";
export async function GET() { const habits = await getPrisma().lifeHabit.findMany({ where: { active: true }, orderBy: { name: "asc" } }); const day = today(); const logs = await getPrisma().lifeHabitLog.findMany({ where: { day: new Date(`${day}T00:00:00Z`) } }); const result = await Promise.all(habits.map(async h => ({ ...h, loggedToday: logs.some(l => l.habitId === h.id), streak: await computeStreak(h.id) }))); return NextResponse.json(result); }
const CATEGORIES = ["gym", "cardio", "nutrition", "sleep", "stress", "sun", "business", "discipline", "learning", "other"];
const PROOFS = ["photo", "note", "linked_task", "none"];
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!name || !CATEGORIES.includes(body?.category)) return NextResponse.json({ error: "A name and a valid category are required." }, { status: 400 });
  const proof = PROOFS.includes(body?.proof) ? body.proof : "note";
  return NextResponse.json(await getPrisma().lifeHabit.create({ data: { id: crypto.randomUUID(), name, category: body.category, cadence: body.cadence === "weekly" ? "weekly" : "daily", pointsPerCompletion: 5, xpPerCompletion: 10, proof, castKey: typeof body.castKey === "string" ? body.castKey : null } }), { status: 201 });
}
