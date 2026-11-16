import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

const defaultStatuses = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const platforms = query.getAll('platform');
  const requestedStatuses = query.getAll('status');
  const format = query.get('format');
  const search = query.get('q') || '';
  const datePresence = query.get('datePresence');
  const from = query.get('from');
  const to = query.get('to');
  const isDateOnly = (value: string | null) => {
    if (value === null) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!isDateOnly(from) || !isDateOnly(to)) {
    return NextResponse.json({ error: 'Use dates in YYYY-MM-DD format.' }, { status: 400 });
  }
  if (from && to && from > to) {
    return NextResponse.json({ error: 'The start date must be on or before the end date.' }, { status: 400 });
  }
  const publishDateRange = from || to ? {
    ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
    ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
  } : undefined;
  const pieces = await getPrisma().piece.findMany({
    where: {
      deletedAt: null,
      status: { in: (requestedStatuses.length ? requestedStatuses : defaultStatuses) as any },
      ...(platforms.length ? { platform: { hasSome: platforms as any } } : {}),
      ...(format ? { format: format as any } : {}),
      ...(datePresence === 'none' ? { plannedPublishAt: null } : datePresence === 'has'
        ? { plannedPublishAt: { not: null, ...(publishDateRange || {}) } }
        : publishDateRange ? { plannedPublishAt: publishDateRange } : {}),
      ...(search ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { hookText: { contains: search, mode: 'insensitive' } }] } : {}),
    },
    include: {
      scripts: { orderBy: { version: 'desc' }, take: 1 },
      cta: { select: { text: true, keyword: true, promise: true } },
      idea: { select: { id: true, title: true } },
      pillar: { select: { id: true, title: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 3000,
  });
  return NextResponse.json({ pieces });
}
