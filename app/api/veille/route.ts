import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const platforms = params.getAll('platform');
  const competitorIds = params.getAll('competitor');
  const search = params.get('q') || '';
  const transcript = params.get('transcript');
  const analysis = params.get('analysis');
  const minViews = Number(params.get('minViews') || 0);
  const maxViews = Number(params.get('maxViews') || 0);
  const minLikes = Number(params.get('minLikes') || 0);
  const maxLikes = Number(params.get('maxLikes') || 0);
  const since = params.get('since');
  const imported = params.get('imported');
  const andFilters: any[] = [];
  if (search) andFilters.push({ OR: [{ title: { contains: search, mode: 'insensitive' } }, { summary: { contains: search, mode: 'insensitive' } }, { transcript: { text: { contains: search, mode: 'insensitive' } } }] });
  if (transcript === 'with') andFilters.push({ transcript: { text: { not: null } } });
  if (transcript === 'without') andFilters.push({ OR: [{ transcriptId: null }, { transcript: { text: null } }, { transcript: { text: '' } }] });
  if (analysis === 'analyzed') andFilters.push({ aiAnalyzedAt: { not: null } });
  if (analysis === 'not_analyzed') andFilters.push({ aiAnalyzedAt: null });
  const where: any = { ...(platforms.length ? { platform: { in: platforms as any } } : {}), ...(competitorIds.length ? { competitorId: { in: competitorIds } } : {}), ...(minViews ? { views: { gte: minViews } } : {}), ...(maxViews ? { views: { lte: maxViews } } : {}), ...(minLikes ? { likes: { gte: minLikes } } : {}), ...(maxLikes ? { likes: { lte: maxLikes } } : {}), ...(since ? { createdAt: { gte: new Date(Date.now() - Number(since) * 86400000) } } : {}), ...(andFilters.length ? { AND: andFilters } : {}) };
  const db = getPrisma();
  const all = await db.scrapedPost.findMany({ where, orderBy: [{ views: 'desc' }, { likes: 'desc' }], take: 1197, include: { competitor: { select: { id: true, name: true, handle: true } }, transcript: { select: { id: true, text: true } } } });
  const refs = imported ? await db.idea.findMany({ where: { sourceType: 'scraped' }, select: { sourceRef: true } }) : [];
  const sourceRefs = new Set(refs.map((item) => item.sourceRef));
  return NextResponse.json(all.filter((post) => imported === 'yes' ? sourceRefs.has(post.url) : imported === 'no' ? !sourceRefs.has(post.url) : true).map((post) => ({ ...post, imported: sourceRefs.has(post.url) })));
}
