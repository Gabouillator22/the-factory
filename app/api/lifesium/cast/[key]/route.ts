import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: { key: string } }) {
  const prisma = getPrisma();
  const person = await prisma.lifeCast.findUnique({ where: { key: params.key } });
  if (!person || !person.active) return NextResponse.json({ error: "Cast member not found" }, { status: 404 });
  const missions = await prisma.lifeMission.findMany({ where: { giverKey: person.key }, orderBy: { createdAt: "desc" }, take: 20 });
  return NextResponse.json({ person, missions, perks: [1, 5, 10].map((threshold) => ({ threshold, unlocked: person.affinity >= threshold })) });
}
