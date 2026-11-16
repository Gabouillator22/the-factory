import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function PATCH(_: Request, { params }: { params: { id: string } }) {
  try {
    const alert = await (getPrisma() as any).bizAlert.update({ where: { id: params.id }, data: { resolved: true, resolvedAt: new Date() } });
    return NextResponse.json(alert);
  } catch { return NextResponse.json({ error: "Could not resolve alert" }, { status: 400 }); }
}
