import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { publicKey, pushConfigured } from "../../../../../lib/lifesium/push";

export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json({ configured: pushConfigured(), publicKey: publicKey() }); }
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  const keys = body?.keys;
  if (!endpoint.startsWith("https://") || !keys?.p256dh || !keys?.auth) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  const prisma = getPrisma();
  const label = typeof body.deviceLabel === "string" ? body.deviceLabel.slice(0, 80) : null;
  await prisma.lifePushSubscription.upsert({ where: { endpoint }, create: { id: crypto.randomUUID(), endpoint, keys, deviceLabel: label }, update: { keys, deviceLabel: label } });
  return NextResponse.json({ ok: true });
}
export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint === "string") await getPrisma().lifePushSubscription.deleteMany({ where: { endpoint: body.endpoint } });
  return NextResponse.json({ ok: true });
}
