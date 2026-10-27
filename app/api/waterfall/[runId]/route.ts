import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';

export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: { runId: string } }) {
  const db: any = getPrisma(); const run = await db.waterfallRun.findUnique({ where: { id: params.runId } }); if (!run) return NextResponse.json({ error: 'Waterfall run not found' }, { status: 404 }); const [pillar, pieces] = await Promise.all([run.sourceType === 'pillar' ? db.pillar.findUnique({ where: { id: run.sourceId }, select: { id: true, title: true, beliefStatement: true, angle: true } }) : null, db.piece.findMany({ where: { waterfallRunId: run.id }, orderBy: { createdAt: 'asc' } })]); const paramsData: any = run.params || {}; return NextResponse.json({ run, root: pillar ? { type: 'pillar', ...pillar } : { type: run.sourceType, id: run.sourceId }, progress: paramsData.progress || {}, done: Boolean(paramsData.done), branches: Object.entries(paramsData.progress || {}).map(([platform, value]: any) => ({ platform, ...value, items: pieces.filter((piece: any) => piece.platform?.[0] === platform || `${piece.platform?.[0]}_${piece.format}` === platform) })) });
}
