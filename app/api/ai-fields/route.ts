import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
import { runAiField } from '../../../lib/ai-fields';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) { const entity = request.nextUrl.searchParams.get('entity'); return NextResponse.json(await getPrisma().aiFieldDefinition.findMany({ where: { active: true, ...(entity ? { entity } : {}) }, orderBy: [{ entity: 'asc' }, { label: 'asc' }] })); }
export async function POST(request: NextRequest) { const body = await request.json(); const field = await getPrisma().aiFieldDefinition.create({ data: { id: body.id || `aif_${body.entity}_${body.key}`, entity: body.entity, key: body.key, label: body.label, outputType: body.outputType, options: body.options || [], prompt: body.prompt, model: body.model || 'haiku', active: true } }); return NextResponse.json(field, { status: 201 }); }
