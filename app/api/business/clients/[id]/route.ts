import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const client = await (getPrisma() as any).bizClient.findUnique({ where: { id: params.id }, include: { projects: { include: { tasks: true } }, tasks: true, payments: true } });
    return client ? NextResponse.json(client) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch { return NextResponse.json({ error: "Business OS tables are not ready" }, { status: 503 }); }
}
