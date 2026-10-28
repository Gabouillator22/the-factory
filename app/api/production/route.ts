import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';

const defaultStatuses = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const platforms = query.getAll('platform');
  const requestedStatuses = query.getAll('status');
  const format = query.get('format');
  const search = query.get('q') || '';
  const pieces = await getPrisma().piece.findMany({
    where: {
      deletedAt: null,
      status: { in: (requestedStatuses.length ? requestedStatuses : defaultStatuses) as any },
      ...(platforms.length ? { platform: { hasSome: platforms as any } } : {}),
      ...(format ? { format: format as any } : {}),
      ...(search ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { hookText: { contains: search, mode: 'insensitive' } }] } : {}),
    },
    include: {
      scripts: { orderBy: { version: 'desc' }, take: 1 },
      idea: { select: { id: true, title: true } },
      pillar: { select: { id: true, title: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 3000,
  });
  return NextResponse.json({ pieces });
}
