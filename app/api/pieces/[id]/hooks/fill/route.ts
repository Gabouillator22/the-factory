import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { fillHookTemplate } from '../../../../../../lib/writing/hooks';

// One finished, piece-specific hook per linked template, in slot order (slot index = UI field index).
// A hook that is already finished (not a template) passes through unchanged, no AI call needed.
// Shares its fill logic (3 scored drafts, self-critiqued, deterministically re-validated) with
// the generate-script pipeline via lib/writing/hooks.ts — one place to fix hook quality, not two.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({})); const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: params.id }, include: { idea: true, pillar: { select: { enrichment: true } } } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    let linkedHookIds: string[] = Array.isArray(body.hookIds) && body.hookIds.length ? body.hookIds.map(String) : [];
    if (!linkedHookIds.length) {
      const rows = await db.$queryRaw<Array<{ hook_id: string }>>`SELECT hook_id FROM piece_hooks WHERE piece_id = ${params.id} ORDER BY position`;
      linkedHookIds = rows.map((r: { hook_id: string }) => r.hook_id);
      if (!linkedHookIds.length && piece.hookId) linkedHookIds = [piece.hookId];
    }
    if (!linkedHookIds.length) return NextResponse.json({ error: 'Link at least one hook template first.' }, { status: 400 });
    const found = await db.hook.findMany({ where: { id: { in: linkedHookIds } } });
    const hooks = linkedHookIds.map((id) => found.find((h: any) => h.id === id)).filter(Boolean);
    const context = { title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, resolution: piece.resolution, notes: piece.notesText, pillar_thesis: piece.pillar?.enrichment?.thesis };
    const candidates = await Promise.all(hooks.map(async (hook: any, index: number) => {
      const filled = await fillHookTemplate({ id: hook.id, text: hook.text, isTemplate: Boolean(hook.isTemplate) }, context, 'hooks-fill', index);
      return { hookId: filled.hookId, template: hook.text, text: filled.text, pattern: filled.pattern || hook.type || 'direct', isTemplate: filled.isTemplate, score: filled.score ?? null, note: filled.note || '' };
    }));
    const updated = await db.piece.update({ where: { id: piece.id }, data: { hookCandidatesJson: candidates, hookId: candidates[0]?.hookId || null, hookText: candidates[0]?.text || null } });
    return NextResponse.json({ candidates, activeHook: updated.hookText });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
