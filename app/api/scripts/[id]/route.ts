import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) { const { body } = await request.json(); if (typeof body !== 'string') return NextResponse.json({ error: 'body required' }, { status: 400 }); const words = body.trim().split(/\s+/).filter(Boolean).length; return NextResponse.json(await getPrisma().script.update({ where: { id: params.id }, data: { body, wordCount: words, estDurationS: Math.round(words / 2.5) } })); }
