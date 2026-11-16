import { PieceStatus } from '@prisma/client';
import { getPrisma } from './prisma';
import { hasUsableTalkingPoints } from './talking-points';

export const statusOrder: PieceStatus[] = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'];
const legacyStatusPosition: Record<string, number> = { backlog: 0, script_validated: 4, to_shoot: 5, in_edit: 8, edited: 9, in_review: 9, approved: 9, scheduled: 9, analyzed: 0, recycled: 0 };
export class WorkflowError extends Error { constructor(public message: string, public status = 400) { super(message); } }

export async function transitionPiece(id: string, nextStatus: PieceStatus, actor = 'human', reason?: string) {
  const db = getPrisma();
  const piece = await db.piece.findUnique({ where: { id }, include: { scripts: { orderBy: { version: 'desc' }, take: 1 }, cta: true } });
  if (!piece) throw new WorkflowError('Piece not found', 404);
  if (!statusOrder.includes(nextStatus)) throw new WorkflowError('Invalid status');
  // Validating an idea is a human decision, like approving a script or marking content posted.
  if (actor !== 'human' && ['idea_validated', 'script_approved', 'posted'].includes(nextStatus)) throw new WorkflowError('This transition requires human approval', 403);
  if (nextStatus === 'script_approved' && !piece.scripts[0]?.body?.trim() && !hasUsableTalkingPoints(piece.coreIdea, piece.scripts[0]?.frameText)) {
    throw new WorkflowError('Add at least one talking point to the frame, or write a full script, before approval');
  }
  if (nextStatus === 'ready_to_post') {
    if (!piece.scripts[0]?.body?.trim()) throw new WorkflowError('A script is required before scheduling');
    if (!piece.ctaId) throw new WorkflowError('A CTA is required before scheduling');
    if (!piece.lintReport || (piece.lintReport as { pass?: boolean }).pass === false) throw new WorkflowError('A passing lint report is required before scheduling');
    if (!piece.videoUrl && !piece.thumbnailUrl) throw new WorkflowError('A final asset is required before scheduling');
  }
  const currentIndex = statusOrder.indexOf(piece.status);
  const nextIndex = statusOrder.indexOf(nextStatus);
  if (nextIndex < 0) throw new WorkflowError('Invalid status');
  // People manage the piece directly from its page and may move it to the
  // appropriate pipeline stage. Automated writers remain strictly sequential.
  if (actor !== 'human') {
    const effectiveCurrent = currentIndex >= 0 ? currentIndex : (legacyStatusPosition[piece.status] ?? -1);
    // Explicit exception: the writing pipeline may start writing from a raw idea or a validated idea, so a
    // script can be generated before the idea is validated (Gabriel may want to test one first).
    const writerStart = nextStatus === 'writing' && ['idea', 'idea_validated'].includes(piece.status);
    if (!writerStart && nextIndex > effectiveCurrent + 1) throw new WorkflowError(`Transition ${piece.status} → ${nextStatus} is not allowed`);
  }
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
