import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const platform = q.get('platform');
  const search = q.get('q') || '';
  const items = await getPrisma().idea.findMany({ where: { deletedAt: null, ...(platform && platform !== 'all' ? { platform: platform as any } : {}), ...(search ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { rawText: { contains: search, mode: 'insensitive' } }, { coreBelief: { contains: search, mode: 'insensitive' } }] } : {}) }, orderBy: { createdAt: 'desc' }, take: 500, include: { pillar: { select: { id: true, title: true } } } });
  return NextResponse.json({ items });
}
export async function POST(request: NextRequest) {
  const body = await request.json();
  const rawText = String(body.rawText || '').trim();
  if (!rawText) return NextResponse.json({ error: 'rawText is required' }, { status: 400 });
  const item = await getPrisma().idea.create({ data: { title: String(body.title || rawText.slice(0, 80)), rawText, sourceType: body.sourceType || 'organic', sourceRef: body.sourceRef || undefined, sourceScrapedId: body.sourceScrapedId || undefined, platform: body.platform || undefined, funnel: body.funnel || undefined, tags: Array.isArray(body.tags) ? body.tags.map(String) : [], createdBy: 'human' } });
  return NextResponse.json(item, { status: 201 });
}
