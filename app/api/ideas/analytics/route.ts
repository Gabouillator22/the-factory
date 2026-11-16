import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getPrisma();
  const [ideas, pieces, levels, themes, pillarStats] = await Promise.all([
    db.idea.findMany({ where: { deletedAt: null }, select: { sourceType: true, platform: true, score: true } }),
    db.piece.findMany({ where: { deletedAt: null }, select: { platform: true, format: true, status: true, category: true } }),
    db.$queryRaw<Array<{ level: string; value: number }>>`SELECT level, count(*)::int AS value FROM v_pillar_stats GROUP BY level ORDER BY value DESC`,
    db.$queryRaw<Array<{ theme_id: string | null; value: number }>>`SELECT theme_id, count(*)::int AS value FROM v_pillar_stats GROUP BY theme_id ORDER BY value DESC`,
    db.$queryRaw<Array<{ pillar_id: string; content_count: number }>>`SELECT pillar_id, content_count FROM v_pillar_stats`,
  ]);
  const count = (values: string[]) => Object.entries(values.reduce<Record<string, number>>((acc, value) => { acc[value] = (acc[value] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const pillarIdsWithContent = new Set(pillarStats.filter((row) => Number(row.content_count) > 0).map((row) => row.pillar_id));
  return NextResponse.json({ pillars: ideas.length, content: pieces.length, platforms: count(pieces.flatMap((piece) => piece.platform)), formats: count(pieces.map((piece) => piece.format)), statuses: count(pieces.map((piece) => piece.status)), categories: count(pieces.map((piece) => piece.category || 'uncategorized')), levels, themes, unscoredPillars: ideas.filter((idea) => idea.score === null).length, pillarsWithoutContent: ideas.length - pillarIdsWithContent.size });
}
