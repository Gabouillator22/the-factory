import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

export const dynamic = 'force-dynamic';

const platforms = new Set(['instagram', 'youtube', 'x', 'tiktok', 'linkedin', 'email']);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const platform = params.get('platform');
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = Math.min(100, Math.max(20, Number(params.get('limit') || 50)));
  const q = params.get('q')?.trim();
  const creator = params.get('creator');
  const since = params.get('since');
  const minViews = Number(params.get('minViews') || 0);
  const maxViews = Number(params.get('maxViews') || 0);
  const hasTranscript = params.get('hasTranscript') === 'yes';
  const transcriptFilter = params.get('transcript');
  const analysisFilter = params.get('analysis');
  const transformed = params.get('transformed');
  const sort = params.get('sort') || 'views';
  const order = params.get('order') === 'asc' ? 'asc' : 'desc';

  if (platform && !platforms.has(platform)) return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 });
  const db = getPrisma();
  const transformedRows = await db.pillar.findMany({ where: { originScrapedId: { not: null }, deletedAt: null }, select: { originScrapedId: true } });
  const transformedIds = transformedRows.map((row) => row.originScrapedId!).filter(Boolean);
  const where: any = {
    deletedAt: null,
    ...(platform ? { platform } : {}),
    ...(creator ? { competitorId: creator } : {}),
    ...(since ? { publishedAt: { gte: new Date(Date.now() - Number(since) * 86400000) } } : {}),
    ...(minViews ? { views: { gte: minViews } } : {}),
    ...(maxViews ? { views: { lte: maxViews } } : {}),
    ...(hasTranscript || transcriptFilter === 'with' ? { transcript: { text: { not: null } } } : {}),
    ...(analysisFilter === 'analyzed' ? { aiAnalyzedAt: { not: null } } : {}),
    ...(analysisFilter === 'not_analyzed' ? { aiAnalyzedAt: null } : {}),
    ...(transformed === 'no' ? { id: { notIn: transformedIds } } : {}),
    ...(transformed === 'yes' ? { id: { in: transformedIds } } : {}),
  };
  const andFilters: any[] = [];
  if (q) andFilters.push({ OR: [{ title: { contains: q, mode: 'insensitive' } }, { summary: { contains: q, mode: 'insensitive' } }, { transcript: { text: { contains: q, mode: 'insensitive' } } }] });
  if (transcriptFilter === 'without') andFilters.push({ OR: [{ transcriptId: null }, { transcript: { text: null } }, { transcript: { text: '' } }] });
  if (andFilters.length) where.AND = andFilters;
  const orderBy: any = sort === 'date'
    ? { publishedAt: { sort: order, nulls: 'last' } }
    : sort === 'creator'
      ? { competitor: { name: order } }
      : sort === 'likes'
        ? { likes: { sort: order, nulls: 'last' } }
        : sort === 'comments'
          ? { comments: { sort: order, nulls: 'last' } }
          : { views: { sort: order, nulls: 'last' } };
  const [items, total, stats, creatorCount, convertedCount] = await Promise.all([
    db.scrapedPost.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit, include: { competitor: { select: { id: true, name: true, handle: true, profileUrl: true } }, transcript: { select: { id: true, text: true, summary: true } }, ideas: { where: { deletedAt: null }, select: { id: true, title: true }, take: 5 } } }),
    db.scrapedPost.count({ where }),
    db.$queryRaw<Array<{ platform: string; total_posts: number; transformed_posts: number; posts_with_transcript: number }>>`SELECT platform, total_posts, transformed_posts, posts_with_transcript FROM v_scraping_stats ORDER BY platform`,
    db.competitor.count(),
    db.$queryRaw<Array<{ count: number }>>`SELECT count(DISTINCT origin_scraped_id)::int AS count FROM pillars WHERE origin_scraped_id IS NOT NULL AND deleted_at IS NULL`,
  ]);
  const scrapedIds = (items as any[]).map((item) => item.id);
  const pillars = scrapedIds.length ? await db.pillar.findMany({ where: { originScrapedId: { in: scrapedIds }, deletedAt: null }, select: { id: true, title: true, originScrapedId: true } }) : [];
  const pillarsByScraped = new Map<string, any[]>();
  for (const pillar of pillars) pillarsByScraped.set(pillar.originScrapedId!, [...(pillarsByScraped.get(pillar.originScrapedId!) || []), pillar]);
  const normalizedStats = stats.map((row) => ({ platform: row.platform, total: Number(row.total_posts), transformed: Number(row.transformed_posts), remaining: Number(row.total_posts) - Number(row.transformed_posts), withTranscript: Number(row.posts_with_transcript) }));
  return NextResponse.json({ items: (items as any[]).map((item: any) => { const linked = pillarsByScraped.get(item.id) || []; return { ...item, ideas: linked, pillars: linked, transformed: linked.length > 0, analyzed: Boolean(item.aiAnalyzedAt) }; }), total, page, limit, pages: Math.max(1, Math.ceil(total / limit)), stats: normalizedStats, creatorCount, convertedCount: Number((convertedCount as any[])[0]?.count || 0) });
}
