import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
export async function GET(request: NextRequest) { const p = request.nextUrl.searchParams; const ids = (p.get('ids') || '').split(',').filter(Boolean); const entity = p.get('entity') || ''; const values = await getPrisma().aiFieldValue.findMany({ where: { entity, entityId: { in: ids } } }); return NextResponse.json(values); }
