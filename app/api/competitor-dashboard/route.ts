import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const db = getPrisma();
  const platform = request.nextUrl.searchParams.get('platform') || '';
  const transcriptFilter = request.nextUrl.searchParams.get('transcript') || '';
  const q = request.nextUrl.searchParams.get('q') || '';
  const sort = request.nextUrl.searchParams.get('sort') || 'views';
  const direction = request.nextUrl.searchParams.get('direction') === 'asc' ? 'asc' : 'desc';
  const sortField = sort === 'likes' || sort === 'publishedAt' ? sort : 'views';
  const requested = request.nextUrl.searchParams.get('creator') || '';
  const competitors = await db.competitor.findMany({ select: { id: true, name: true, handle: true, profileUrl: true, website: true } });
  const selectedId = competitors.some((item) => item.id === requested) ? requested : competitors[0]?.id;
  if (!selectedId) return NextResponse.json({ competitors: [], selected: null, posts: [], ideas: [], metrics: { posts: 0, ideas: 0, views: 0, avgViews: 0, byPlatform: [] } });
  const selected = competitors.find((item) => item.id === selectedId) || null;
  const posts = await db.scrapedPost.findMany({ where: { competitorId: selectedId, ...(platform ? { platform: platform as any } : {}), ...(transcriptFilter === 'yes' ? { transcript: { text: { not: null, notIn: [''] } } } : transcriptFilter === 'no' ? { OR: [{ transcriptId: null }, { transcript: { text: null } }, { transcript: { text: '' } }] } : {}), ...(q ? { AND: [{ OR: [{ title: { contains: q, mode: 'insensitive' } }, { summary: { contains: q, mode: 'insensitive' } }, { transcript: { text: { contains: q, mode: 'insensitive' } } }] }] } : {}) }, orderBy: [{ [sortField]: { sort: direction, nulls: 'last' } }, { createdAt: 'desc' }], include: { transcript: { select: { id: true, text: true } } } });
  const ideas = await db.idea.findMany({ where: { sourceScrapedId: { in: posts.map((item) => item.id) }, deletedAt: null }, orderBy: { createdAt: 'desc' }, include: { _count: { select: { pieces: true } } }, take: 200 });
  const byPlatform = Object.entries(posts.reduce((acc: Record<string, number>, item) => { acc[item.platform] = (acc[item.platform] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ name, posts: value }));
  const views = posts.map((item) => item.views || 0);
  return NextResponse.json({ competitors, selected, posts, ideas, metrics: { posts: posts.length, ideas: ideas.length, views: views.reduce((sum, value) => sum + value, 0), avgViews: views.length ? Math.round(views.reduce((sum, value) => sum + value, 0) / views.length) : 0, transcripts: posts.filter((item) => item.transcript?.text).length, likes: posts.reduce((sum, item) => sum + (item.likes || 0), 0), comments: posts.reduce((sum, item) => sum + (item.comments || 0), 0), byPlatform } });
}
