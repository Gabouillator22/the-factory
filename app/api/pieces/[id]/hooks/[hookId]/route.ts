import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';

export async function DELETE(_: Request, { params }: { params: { id: string; hookId: string } }) {
  const db: any = getPrisma();
  try {
    await db.$transaction(async (tx: any) => {
      const piece = await tx.piece.findUnique({ where: { id: params.id } });
      if (!piece) throw new Error('Piece not found');
      const links: Array<{ id: string; text: string }> = await tx.$queryRaw`SELECT h.id,h.text FROM piece_hooks ph JOIN hooks h ON h.id=ph.hook_id WHERE ph.piece_id=${params.id} ORDER BY ph.position`;
      const candidates: any[] = Array.isArray(piece.hookCandidatesJson) ? piece.hookCandidatesJson : [];
      const stillLinked = links.some((hook) => hook.id === params.hookId);
      const isCandidate = candidates.some((candidate) => candidate.hookId === params.hookId);
      if (!stillLinked && !isCandidate) return;

      if (stillLinked) await tx.$executeRaw`DELETE FROM piece_hooks WHERE piece_id=${params.id} AND hook_id=${params.hookId}`;
      const remainingLinks = links.filter((hook) => hook.id !== params.hookId);
      const remainingCandidates = candidates.filter((candidate) => candidate.hookId !== params.hookId);
      const activeCandidate = remainingCandidates[0];
      const activeLinked = remainingLinks[0];
      await tx.piece.update({
        where: { id: params.id },
        data: {
          hookId: activeCandidate?.hookId || activeLinked?.id || null,
          hookText: activeCandidate?.text || activeLinked?.text || null,
          hookCandidatesJson: remainingCandidates,
        },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 400 });
  }
}
