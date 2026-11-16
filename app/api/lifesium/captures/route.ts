import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json(await getPrisma().lifeCapture.findMany({ orderBy: { takenAt: "desc" }, take: 100 })); }
export async function POST(request: Request) { const body = await request.json(); if (typeof body.imageUrl !== "string") return NextResponse.json({ error: "imageUrl is required" }, { status: 400 }); return NextResponse.json(await getPrisma().lifeCapture.create({ data: { id: crypto.randomUUID(), imageUrl: body.imageUrl, takenAt: new Date(), kind: body.kind || "other", analysis: body.analysis || {}, confidence: Number(body.confidence || 0) } }), { status: 201 }); }
