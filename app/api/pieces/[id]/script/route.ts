import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';

function metrics(body: string) { const words = body.trim().split(/\s+/).filter(Boolean).length; return { wordCount: words, estDurationS: Math.round(words / 2.5) }; }
export async function GET(_: NextRequest, { params }: { params: { id: string } }) { return NextResponse.json({ scripts: await getPrisma().script.findMany({ where: { pieceId: params.id }, orderBy: { version: 'desc' } }) }); }
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const { body = '', structureId = null, flags = [] } = await request.json(); if (typeof body !== 'string') return NextResponse.json({ error: 'body must be a string' }, { status: 400 });
  const db = getPrisma(); const piece = await db.piece.findUnique({ where: { id: params.id } }); if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
  const latest = await db.script.findFirst({ where: { pieceId: params.id }, orderBy: { version: 'desc' } });
  const script = await db.script.create({ data: { pieceId: params.id, body, version: (latest?.version || 0) + 1, structureLibId: structureId, flags: Array.isArray(flags) ? flags.map(String) : [], ...metrics(body) } });
  if (piece.status === 'idea') await db.piece.update({ where: { id: params.id }, data: { status: 'scripted' } }); return NextResponse.json(script, { status: 201 });
}
