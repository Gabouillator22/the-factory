import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getPrisma } from '../../../lib/prisma';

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

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim(); const theme = request.nextUrl.searchParams.get('theme'); const withoutContent = request.nextUrl.searchParams.get('withoutContent') === '1'; const page = Math.max(1, Number(request.nextUrl.searchParams.get('page') || 1)); const limit = Math.min(100, Math.max(12, Number(request.nextUrl.searchParams.get('limit') || 50)));
  const where: any = { deletedAt: null, ...(theme ? { pillarThemeId: theme } : {}), ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { beliefStatement: { contains: q, mode: 'insensitive' } }, { angle: { contains: q, mode: 'insensitive' } }, { icpSegment: { contains: q, mode: 'insensitive' } }] } : {}), ...(withoutContent ? { pieces: { none: { deletedAt: null } } } : {}) };
  const db = getPrisma(); const [items, total, themes] = await Promise.all([db.pillar.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { pillarTheme: true, pieces: { where: { deletedAt: null }, select: { id: true, title: true, platform: true, format: true, status: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: 500 } } }), db.pillar.count({ where }), db.pillarTheme.findMany({ orderBy: { name: 'asc' } })]);
  const stats = items.length ? await db.$queryRaw<Array<any>>`SELECT pillar_id, content_count, published_count, total_views, platform_counts, format_counts FROM v_pillar_stats WHERE pillar_id IN (${Prisma.join(items.map((item) => item.id))})` : [];
  const byId = new Map(stats.map((row) => [row.pillar_id, row]));
  return NextResponse.json(jsonSafe({ items: items.map((item) => ({ ...publicPillar(item), stats: byId.get(item.id) || { content_count: 0, published_count: 0, total_views: 0, platform_counts: {} } })), themes, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }));
}

export async function POST(request: NextRequest) {
  try { const body = await request.json(); const title = String(body.title || '').trim(); if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 }); const pillar = await getPrisma().pillar.create({ data: { title, beliefStatement: body.idea || body.beliefStatement || null, angle: body.angle || null, icpSegment: body.target || body.icpSegment || null, pillarThemeId: body.themeId || body.pillarThemeId || null, originType: 'manual', tags: [], proofSources: [] } }); return NextResponse.json(jsonSafe(publicPillar(pillar)), { status: 201 }); } catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}
