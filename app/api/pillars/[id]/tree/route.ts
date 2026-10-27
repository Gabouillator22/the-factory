import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const db = getPrisma();
  const current = await db.idea.findUnique({ where: { id: params.id }, include: { sourceScraped: { include: { competitor: true } } } });
  if (!current) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 });
  let root: any = current; const seen = new Set<string>();
  while (root.parentIdeaId && !seen.has(root.id)) { seen.add(root.id); const parent = await db.idea.findUnique({ where: { id: root.parentIdeaId }, include: { sourceScraped: { include: { competitor: true } } } }); if (!parent) break; root = parent; }
  const rows = await db.idea.findMany({ where: { OR: [{ id: root.id }, { parentIdeaId: root.id }, { parentIdeaId: current.id }] }, include: { pieces: { select: { id: true, title: true, platform: true, format: true, status: true } }, sourceCompetitor: true }, orderBy: { createdAt: 'asc' } });
  return NextResponse.json({ root: { ...root, sourceScraped: root.sourceScraped ? { id: root.sourceScraped.id, title: root.sourceScraped.title, url: root.sourceScraped.url, competitor: root.sourceScraped.competitor } : null }, currentId: current.id, nodes: rows });
}
