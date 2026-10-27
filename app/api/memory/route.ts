import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export async function GET() { return NextResponse.json(await getPrisma().agentMemory.findMany({ orderBy: [{ scope: 'asc' }, { createdAt: 'desc' }] })); }
export async function POST(request: NextRequest) { const body = await request.json(); if (!body.scope || !body.key || !body.value) return NextResponse.json({ error: 'scope, key and value are required' }, { status: 400 }); return NextResponse.json(await getPrisma().agentMemory.upsert({ where: { scope_key: { scope: body.scope, key: body.key } }, create: { scope: body.scope, key: body.key, value: body.value }, update: { value: body.value } })); }
