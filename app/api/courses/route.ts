import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";
export async function GET() { const courses = await getPrisma().course.findMany({ orderBy: { createdAt: "desc" } }); return NextResponse.json({ courses }); }
export async function POST(request: Request) { let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); } const name = String(body.name || "").trim(); if (!name) return NextResponse.json({ error: "Course name is required." }, { status: 400 }); const course = await getPrisma().course.create({ data: { id: randomUUID(), name: name.slice(0, 160), lessons: Array.isArray(body.lessons) ? body.lessons.slice(0, 100) : [], active: false } }); return NextResponse.json({ course }, { status: 201 }); }
