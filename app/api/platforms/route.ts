import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
import { Platform } from '@prisma/client';

const valid = new Set(['instagram', 'youtube', 'x', 'linkedin', 'tiktok']);
const production = new Set(['scripted', 'script_validated', 'to_shoot', 'shot', 'in_edit', 'edited', 'in_review', 'approved', 'scheduled']);

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('p') || 'instagram';
  const platform = (valid.has(raw) ? raw : 'instagram') as Platform;
  const db = getPrisma();
  const now = new Date();
  const in14 = new Date(now); in14.setDate(in14.getDate() + 14);
  const pieces = await db.piece.findMany({ where: { platform: { has: platform }, deletedAt: null }, orderBy: { updatedAt: 'desc' }, take: 500, select: { id: true, title: true, hookText: true, format: true, status: true, plannedPublishAt: true, publishedAt: true, createdAt: true, views: true, thumbnailUrl: true } });
  const scraped = await db.scrapedPost.findMany({ where: { platform }, orderBy: [{ views: 'desc' }, { createdAt: 'desc' }], take: 10, select: { id: true, title: true, url: true, views: true, likes: true, competitor: { select: { name: true, handle: true, profileUrl: true } } } });
  const recent = pieces.filter((p) => p.status === 'posted' && p.publishedAt && p.publishedAt >= new Date(now.getTime() - 90 * 86400000));
  const weeks = Array.from({ length: 13 }, (_, i) => { const end = new Date(now.getTime() - (12 - i) * 7 * 86400000); const start = new Date(end.getTime() - 7 * 86400000); return { label: `${start.getDate()}/${start.getMonth() + 1}`, value: recent.filter((p) => p.publishedAt! >= start && p.publishedAt! < end).length }; });
  const formats = Object.entries(pieces.reduce<Record<string, number>>((a, p) => { a[p.format] = (a[p.format] || 0) + 1; return a; }, {})).map(([name, value]) => ({ name, value }));
  const upcoming = pieces.filter((p) => p.plannedPublishAt && p.plannedPublishAt >= now && p.plannedPublishAt <= in14 && ['scheduled', 'approved'].includes(p.status)).sort((a, b) => +a.plannedPublishAt! - +b.plannedPublishAt!).slice(0, 10);
  const statusCounts = Object.fromEntries(['idea', 'backlog', 'scripted', 'to_shoot', 'in_edit', 'in_review', 'scheduled'].map((s) => [s, pieces.filter((p) => p.status === s).length]));
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7)); weekStart.setHours(0, 0, 0, 0);
  const weekPlanned = pieces.filter((p) => p.plannedPublishAt && p.plannedPublishAt >= weekStart && p.plannedPublishAt < new Date(weekStart.getTime() + 7 * 86400000)).length;
  const weekPosted = pieces.filter((p) => p.status === 'posted' && p.publishedAt && p.publishedAt >= weekStart).length;
  const last = pieces.filter((p) => p.status === 'posted' && p.publishedAt).sort((a, b) => +b.publishedAt! - +a.publishedAt!)[0] || null;
  const days30 = pieces.filter((p) => p.status === 'posted' && p.publishedAt && p.publishedAt >= new Date(now.getTime() - 30 * 86400000)).length;
  return NextResponse.json({ platform, pieces, scraped, weeks, formats, upcoming, statusCounts, kpis: { total: pieces.length, posted: pieces.filter((p) => p.status === 'posted').length, production: pieces.filter((p) => production.has(p.status)).length, backlog: pieces.filter((p) => p.status === 'idea' || p.status === 'backlog').length, hooks: new Set(pieces.map((p) => p.hookText).filter(Boolean)).size, scraped: scraped.length }, signals: { productionRate: weekPlanned ? Math.round((weekPosted / weekPlanned) * 100) : 0, backlogDays: days30 ? Math.round((pieces.filter((p) => p.status === 'idea' || p.status === 'backlog').length / (days30 / 30)) * 10) / 10 : null, last }, channel: null });
}
