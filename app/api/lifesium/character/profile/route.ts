import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
export async function PATCH(request: Request) {
  const body = await request.json();
  const data: { codename?: string; portraitUrl?: string | null } = {};
  if (typeof body.codename === "string") data.codename = body.codename.trim().slice(0, 80);
  if (typeof body.portraitUrl === "string" || body.portraitUrl === null) data.portraitUrl = body.portraitUrl;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Only codename and portraitUrl can be changed." }, { status: 400 });
  return NextResponse.json(await getPrisma().lifeCharacter.upsert({ where: { id: "main" }, create: { id: "main", codename: data.codename || "Gabriel", rankTitle: "Rookie", portraitUrl: data.portraitUrl }, update: data }));
}
