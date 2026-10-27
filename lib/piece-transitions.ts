import { PieceStatus } from '@prisma/client';
import { getPrisma } from './prisma';

export const statusOrder: PieceStatus[] = ['idea', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];
export class WorkflowError extends Error { constructor(public message: string, public status = 400) { super(message); } }

export async function transitionPiece(id: string, nextStatus: PieceStatus, actor = 'human', reason?: string) {
  const db = getPrisma();
  const piece = await db.piece.findUnique({ where: { id }, include: { scripts: { orderBy: { version: 'desc' }, take: 1 }, cta: true } });
  if (!piece) throw new WorkflowError('Piece not found', 404);
  if (!statusOrder.includes(nextStatus)) throw new WorkflowError('Invalid status');
  if (actor !== 'human' && ['script_approved', 'posted'].includes(nextStatus)) throw new WorkflowError('This transition requires human approval', 403);
  if (nextStatus === 'script_approved' && !piece.scripts[0]?.body?.trim()) throw new WorkflowError('A script is required before approval');
  if (nextStatus === 'ready_to_post') {
    if (!piece.scripts[0]?.body?.trim()) throw new WorkflowError('A script is required before scheduling');
    if (!piece.ctaId) throw new WorkflowError('A CTA is required before scheduling');
    if (!piece.lintReport || (piece.lintReport as { pass?: boolean }).pass === false) throw new WorkflowError('A passing lint report is required before scheduling');
    if (!piece.videoUrl && !piece.thumbnailUrl) throw new WorkflowError('A final asset is required before scheduling');
  }
  const currentIndex = statusOrder.indexOf(piece.status); const nextIndex = statusOrder.indexOf(nextStatus);
  if (nextIndex < 0 || nextIndex > currentIndex + 1) throw new WorkflowError(`Transition ${piece.status} → ${nextStatus} is not allowed`);
  return db.$transaction(async (tx) => {
    const updated = await tx.piece.update({ where: { id }, data: { status: nextStatus } });
    await tx.pieceStatusEvent.create({ data: { pieceId: id, fromStatus: piece.status, toStatus: nextStatus, actor, reason } });
    return updated;
  });
}

export function workflowErrorResponse(error: unknown) {
  if (error instanceof WorkflowError) return { error: error.message, status: error.status };
  return { error: String(error), status: 500 };
}
