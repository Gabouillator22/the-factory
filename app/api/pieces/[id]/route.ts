import { NextRequest, NextResponse } from 'next/server';
import { PieceStatus } from '@prisma/client';
import { getPrisma } from '../../../../lib/prisma';
import { assertCompatibleFormat, parseFormat, parsePlatforms } from '../../../../lib/validation';
import { transitionPiece, workflowErrorResponse } from '../../../../lib/piece-workflow';
import { getOrCreateWeek } from '../../../../lib/production-weeks';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const item = await getPrisma().piece.findUnique({ where: { id: params.id }, include: { scripts: { orderBy: { version: 'desc' } }, notes: true, links: true, pillar: true, idea: true, hook: true, cta: { include: { resource: true } }, structure: true } });
  return item ? NextResponse.json(item) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json(); const db = getPrisma(); const current = await db.piece.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    if ('status' in body) { const next = body.status as PieceStatus; if (Object.keys(body).length === 1) return NextResponse.json(await transitionPiece(params.id, next, 'human')); await transitionPiece(params.id, next, 'human'); }
    const data: Record<string, unknown> = {};
    for (const key of ['title', 'hookText', 'category', 'postUrl', 'videoUrl', 'thumbnailUrl', 'language', 'durationSec', 'angle', 'who', 'pain', 'why', 'resolution', 'notesText', 'archetype', 'deliveryMode', 'funnel']) if (key in body) data[key] = body[key] ?? null;
    const nextPlatform = 'platform' in body ? parsePlatforms(body.platform) : current.platform; const nextFormat = 'format' in body ? parseFormat(body.format) : current.format; await assertCompatibleFormat(nextPlatform[0], nextFormat, { allowArchived: nextFormat === current.format });
    if ('platform' in body) data.platform = nextPlatform; if ('format' in body) data.format = nextFormat;
    if ('hookId' in body) { data.hookId = body.hookId || null; if (body.hookId) { const hook = await db.hook.findUnique({ where: { id: body.hookId } }); if (!hook) return NextResponse.json({ error: 'Hook not found' }, { status: 404 }); data.hookText = hook.text; } else data.hookText = null; }
    if ('ctaId' in body) { data.ctaId = body.ctaId || null; if (body.ctaId) { const cta = await db.cta.findUnique({ where: { id: body.ctaId } }); if (!cta) return NextResponse.json({ error: 'CTA not found' }, { status: 404 }); data.ctaText = cta.text || cta.name; } else data.ctaText = null; }
    if ('structureId' in body) data.structureId = body.structureId || null; if ('ideaId' in body) data.ideaId = body.ideaId || null; if ('pillarId' in body) data.pillarId = body.pillarId || null;
    if ('plannedPublishAt' in body) data.plannedPublishAt = body.plannedPublishAt ? new Date(body.plannedPublishAt) : null; if ('publishedAt' in body) data.publishedAt = body.publishedAt ? new Date(body.publishedAt) : null;
    if ('productionDate' in body) {
      data.productionDate = body.productionDate ? new Date(body.productionDate) : null;
      // Setting a production date assigns the piece to the week that owns it (get-or-create), so
      // the KPI buckets and goal tracking pick it up without a separate manual week-picker.
      data.productionWeekId = data.productionDate ? (await getOrCreateWeek(db, data.productionDate as Date)).id : null;
    }
    return NextResponse.json(await db.piece.update({ where: { id: params.id }, data }));
  } catch (error) { const result = workflowErrorResponse(error); return NextResponse.json({ error: result.error }, { status: result.status }); }
}
