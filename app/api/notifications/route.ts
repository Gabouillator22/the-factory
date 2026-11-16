import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";

export const dynamic = "force-dynamic";
export async function GET() {
  const prisma = getPrisma();
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.notification.count({ where: { readAt: null } }),
  ]);
  return NextResponse.json({ items, unread });
}
export async function PATCH(request: Request) {
  const body = await request.json();
  const prisma = getPrisma();
  if (body.all === true) {
    const result = await prisma.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
    return NextResponse.json({ updated: result.count });
  }
  if (typeof body.id !== "string") return NextResponse.json({ error: "id required" }, { status: 400 });
  const item = await prisma.notification.update({ where: { id: body.id }, data: { readAt: new Date() } });
  return NextResponse.json(item);
}
