import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const db = getPrisma();
  const piece = await db.piece.findUnique({ where: { id: params.id }, include: { idea: { include: { pillar: true, sourceScraped: true } }, pillar: true } });
  if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
  const [siblings, children] = await Promise.all([
    piece.parentPieceId ? db.piece.findMany({ where: { parentPieceId: piece.parentPieceId, id: { not: piece.id } }, take: 20, orderBy: { updatedAt: 'desc' } }) : [],
    db.piece.findMany({ where: { parentPieceId: piece.id }, take: 20, orderBy: { updatedAt: 'desc' } }),
  ]);
  return NextResponse.json({ idea: piece.idea, pillar: piece.pillar || piece.idea?.pillar, siblings, children, sourceScraped: piece.idea?.sourceScraped || null });
}
