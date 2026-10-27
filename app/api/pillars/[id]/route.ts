import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';

export const dynamic = 'force-dynamic';

function publicPillar<T extends Record<string, any>>(pillar: T) {
  const { status: _status, waterfallStatus: _waterfallStatus, plannedWeek: _plannedWeek, ...rest } = pillar;
  return rest;
}

function jsonSafe(value: any): any {
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, jsonSafe(item)]));
  return value;
}

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const db: any = getPrisma(); const pillar = await db.pillar.findFirst({ where: { id: params.id, deletedAt: null }, include: { pillarTheme: true, pieces: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } } } });
  if (!pillar) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 });
  const [originScraped, originPiece, stats] = await Promise.all([pillar.originScrapedId ? db.scrapedPost.findUnique({ where: { id: pillar.originScrapedId }, include: { competitor: true, transcript: true } }) : null, pillar.originPieceId ? db.piece.findUnique({ where: { id: pillar.originPieceId }, select: { id: true, title: true, platform: true, format: true } }) : null, db.$queryRaw`SELECT * FROM v_pillar_stats WHERE pillar_id = ${params.id}`]);
  return NextResponse.json(jsonSafe({ pillar: publicPillar(pillar), origin: { scrapedPost: originScraped, piece: originPiece }, stats: stats[0] || null }));
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try { const body = await request.json(); if (['status', 'waterfallStatus', 'plannedWeek', 'platform', 'format'].some((key) => key in body)) return NextResponse.json({ error: 'Pillars have no status, platform, format, or workflow fields.' }, { status: 400 }); const data: any = {}; const mapped: Record<string, string> = { idea: 'beliefStatement', target: 'icpSegment', themeId: 'pillarThemeId' }; for (const [key, value] of Object.entries(body)) { const field = mapped[key] || key; if (['title', 'beliefStatement', 'angle', 'icpSegment', 'enemy', 'cost', 'notes', 'pillarThemeId'].includes(field)) data[field] = value || null; } return NextResponse.json(jsonSafe(publicPillar(await getPrisma().pillar.update({ where: { id: params.id }, data })))); } catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}
