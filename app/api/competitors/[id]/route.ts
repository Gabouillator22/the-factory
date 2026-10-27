import { NextRequest, NextResponse } from 'next/server'; import { getPrisma } from '../../../../lib/prisma';
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) { const { notes } = await request.json(); return NextResponse.json(await getPrisma().competitor.update({ where: { id: params.id }, data: { notes: String(notes || '') } })); }
