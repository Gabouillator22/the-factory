import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json(await getPrisma().lifeGoal.findMany({ where: { status: "active" }, orderBy: [{ metric: "asc" }, { target: "asc" }] })); }
export async function PATCH(request: Request) {
  const body = await request.json();
  if (typeof body.key !== "string" || !Number.isFinite(Number(body.target)) || Number(body.target) < 0 || !["above", "below"].includes(body.direction)) return NextResponse.json({ error: "A goal key, non-negative target, and direction are required." }, { status: 400 });
  const goal = await getPrisma().lifeGoal.update({ where: { key: body.key }, data: { target: Number(body.target), direction: body.direction } });
  return NextResponse.json(goal);
}
