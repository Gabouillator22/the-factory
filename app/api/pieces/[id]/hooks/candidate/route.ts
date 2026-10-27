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
    const index = candidates.findIndex((c) => c.hookId === hookId);
    if (index === -1) return NextResponse.json({ error: 'That hook is not linked to this piece' }, { status: 404 });
    candidates[index] = { ...candidates[index], text, edited: true };
    const data: any = { hookCandidatesJson: candidates };
    if (index === 0) data.hookText = text;
    const updated = await db.piece.update({ where: { id: params.id }, data });
    return NextResponse.json({ candidates: updated.hookCandidatesJson });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
