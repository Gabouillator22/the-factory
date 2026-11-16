import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { refreshLifesiumNews } from "../../../../lib/lifesium/news";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  await refreshLifesiumNews(url.searchParams.get("refresh") === "1");
  const state = url.searchParams.get("state");
  const items = await getPrisma().lifeNewsItem.findMany({ where: state === "saved" ? { state } : { state: { not: "dismissed" } }, orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }], take: 50 });
  return NextResponse.json({ items });
}
export async function PATCH(request: Request) {
  const body = await request.json();
  if (typeof body.id !== "string" || !["new", "read", "saved", "dismissed", "sent_to_factory"].includes(body.state)) return NextResponse.json({ error: "An item id and valid state are required." }, { status: 400 });
  return NextResponse.json(await getPrisma().lifeNewsItem.update({ where: { id: body.id }, data: { state: body.state } }));
}
