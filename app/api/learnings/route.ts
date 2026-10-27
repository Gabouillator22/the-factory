import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export async function GET() { const item = await getPrisma().setting.findUnique({ where: { key: 'learnings_current' } }); return NextResponse.json(item?.value || { patterns: [], updated_at: null }); }
export async function PATCH(request: NextRequest) { const value = await request.json(); return NextResponse.json(await getPrisma().setting.upsert({ where: { key: 'learnings_current' }, create: { key: 'learnings_current', value }, update: { value } })); }
