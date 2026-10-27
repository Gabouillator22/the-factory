import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';

const templates = [
  { type: 'shoot', title: 'Footage captured' },
  { type: 'edit', title: 'Rough cut assembled' },
  { type: 'review', title: 'Review and story pass' },
  { type: 'edit', title: 'Color grade and audio' },
  { type: 'caption', title: 'Captions checked' },
  { type: 'review', title: 'Export and final quality check' },
  { type: 'schedule', title: 'Publishing details ready' },
] as const;

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const tasks = await getPrisma().task.findMany({ where: { pieceId: params.id }, orderBy: { createdAt: 'asc' } });
  return NextResponse.json({ tasks });
}

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  const db = getPrisma();
  const piece = await db.piece.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!piece) return NextResponse.json({ error: 'Content not found' }, { status: 404 });
  const existing = await db.task.findMany({ where: { pieceId: params.id }, select: { title: true } });
  const titles = new Set(existing.map((task) => task.title));
  const missing = templates.filter((task) => !titles.has(task.title));
  if (missing.length) await db.task.createMany({ data: missing.map((task) => ({ ...task, pieceId: params.id })) });
  return NextResponse.json({ tasks: await db.task.findMany({ where: { pieceId: params.id }, orderBy: { createdAt: 'asc' } }) });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const body = await request.json();
  if (typeof body.taskId !== 'string' || !['backlog', 'in_progress', 'blocked', 'done', 'skipped'].includes(body.status)) {
    return NextResponse.json({ error: 'A valid taskId and task status are required' }, { status: 400 });
  }
  const result = await getPrisma().task.updateMany({ where: { id: body.taskId, pieceId: params.id }, data: { status: body.status } });
  return result.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Task not found for this content' }, { status: 404 });
}
