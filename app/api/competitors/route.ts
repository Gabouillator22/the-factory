import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || '';
  const competitors = await getPrisma().competitor.findMany({ where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { handle: { contains: q, mode: 'insensitive' } }] } : {}, include: { scraped: { select: { id: true, views: true, createdAt: true } } }, orderBy: { name: 'asc' } });
  return NextResponse.json(competitors.map((c) => { const posts = c.scraped; const views = posts.map((p) => p.views || 0); return { id: c.id, name: c.name, handle: c.handle, website: c.website, profileUrl: c.profileUrl, notes: c.notes, postCount: posts.length, totalViews: views.reduce((a, b) => a + b, 0), averageViews: views.length ? Math.round(views.reduce((a, b) => a + b, 0) / views.length) : 0, sparkline: posts.sort((a, b) => +a.createdAt - +b.createdAt).slice(-10).map((p) => p.views || 0) }; }).sort((a, b) => b.postCount - a.postCount));
}
