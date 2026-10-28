import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
export const dynamic = 'force-dynamic';
export async function GET() { return NextResponse.json(await getPrisma().designSystem.findMany({ orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }] })); }
export async function POST(request: NextRequest) { const body = await request.json(); const db = getPrisma(); const spec = body.spec || {}; if (body.isDefault) await db.designSystem.updateMany({ data: { isDefault: false } }); const created = await db.designSystem.create({ data: { name: String(body.name || 'Untitled design system'), spec, sourceAssetIds: Array.isArray(body.sourceAssetIds) ? body.sourceAssetIds.map(String) : [], isDefault: Boolean(body.isDefault) } }); return NextResponse.json(created, { status: 201 }); }
