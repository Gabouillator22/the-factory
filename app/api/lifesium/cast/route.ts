import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json(await getPrisma().lifeCast.findMany({ where: { active: true }, orderBy: [{ circle: "asc" }, { unlockLevel: "asc" }, { name: "asc" }] })); }
export async function PATCH(request: Request) {
  const body = await request.json();
  if (typeof body.key !== "string") return NextResponse.json({ error: "key is required" }, { status: 400 });
  const data: any = {}; for (const field of ["portraitUrl", "playlistUrl", "active"]) if (field in body) data[field] = body[field];
  return NextResponse.json(await getPrisma().lifeCast.update({ where: { key: body.key }, data }));
}
