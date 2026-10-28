import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { cleanDashes } from '../../../../../../lib/writing/layers';

// Gabriel edits one filled hook's text directly in a slot (Script Studio textarea autosave).
// Updates only that slot in pieces.hook_candidates; never mutates the shared Hook template row.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json(); const hookId = String(body.hookId || ''); const text = cleanDashes(String(body.text || '').trim());
    if (!hookId || !text) return NextResponse.json({ error: 'hookId and text are required' }, { status: 400 });
    const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: params.id } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const candidates: any[] = Array.isArray(piece.hookCandidatesJson) ? piece.hookCandidatesJson : [];
    const linked = await db.$queryRaw<Array<{ id: string; text: string; type: string | null; is_template: boolean }>>`SELECT h.id,h.text,h.type,h.is_template FROM hooks h WHERE h.id=${hookId} AND (EXISTS (SELECT 1 FROM piece_hooks ph WHERE ph.piece_id=${params.id} AND ph.hook_id=h.id) OR EXISTS (SELECT 1 FROM pieces p WHERE p.id=${params.id} AND p.hook_id=h.id))`;
    const existingCandidate = candidates.find((candidate) => candidate.hookId === hookId);
    const hook = linked[0] || (existingCandidate ? await db.hook.findUnique({ where: { id: hookId } }) : null);
    if (!hook) return NextResponse.json({ error: 'This hook is no longer linked to this piece. Refresh the page and link it again if needed.' }, { status: 409 });
    let index = candidates.findIndex((c) => c.hookId === hookId);
    if (index === -1) {
      candidates.push({ hookId, template: hook.text, text: hook.text, isTemplate: hook.isTemplate ?? hook.is_template, pattern: hook.type || '' });
      index = candidates.length - 1;
    }
    candidates[index] = { ...candidates[index], text, edited: true };
    const data: any = { hookCandidatesJson: candidates };
    if (index === 0) data.hookText = text;
    const updated = await db.piece.update({ where: { id: params.id }, data });
    return NextResponse.json({ candidates: updated.hookCandidatesJson });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
