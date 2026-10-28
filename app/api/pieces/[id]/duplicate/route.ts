import { NextRequest, NextResponse } from 'next/server';
import { Platform } from '@prisma/client';
import { getPrisma } from '../../../../../lib/prisma';
import { assertCompatibleFormat, parseFormat, parsePlatforms } from '../../../../../lib/validation';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  let createdId: string | null = null;
  try {
    const body = await request.json();
    const db = getPrisma();
    const original = await db.piece.findFirst({ where: { id: params.id, deletedAt: null } });
    if (!original) return NextResponse.json({ error: 'Content not found' }, { status: 404 });

    const platform = parsePlatforms(body.platform ?? original.platform) as Platform[];
    const format = parseFormat(body.format ?? original.format);
    await assertCompatibleFormat(platform[0], format, { allowArchived: format === original.format });
    const duplicate = await db.piece.create({
      data: {
        parentPieceId: original.id,
        pillarId: original.pillarId,
        ideaId: original.ideaId,
        title: String(body.title ?? `${original.title || 'Untitled content'} (copy)`).trim() || 'Untitled content',
        platform,
        format,
        status: 'idea',
        hookText: original.hookText,
        hookCandidatesJson: original.hookCandidatesJson ?? undefined,
        hookId: original.hookId,
        ctaId: original.ctaId,
        structureId: original.structureId,
        category: original.category,
        funnel: original.funnel,
        tier: original.tier,
        language: original.language,
        ctaText: original.ctaText,
        proofSource: original.proofSource,
        isIllustrative: original.isIllustrative,
        angle: original.angle,
        who: original.who,
        pain: original.pain,
        why: original.why,
        resolution: original.resolution,
        archetype: original.archetype,
        deliveryMode: original.deliveryMode,
        notesText: original.notesText,
        tags: [...original.tags],
        createdBy: 'human',
      },
    });
    createdId = duplicate.id;
    return NextResponse.json({ piece: duplicate }, { status: 201 });
  } catch (error) {
    if (createdId) await getPrisma().piece.updateMany({ where: { id: createdId, deletedAt: null }, data: { deletedAt: new Date() } }).catch(() => undefined);
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
