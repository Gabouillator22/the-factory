import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) { const body = await request.json(); const db = getPrisma(); if (body.isDefault) await db.designSystem.updateMany({ where: { id: { not: params.id } }, data: { isDefault: false } }); return NextResponse.json(await db.designSystem.update({ where: { id: params.id }, data: { name: body.name, spec: body.spec, sourceAssetIds: body.sourceAssetIds, isDefault: body.isDefault } })); }
