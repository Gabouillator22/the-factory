import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const idea = await getPrisma().idea.findUnique({ where: { id: params.id }, include: { pillar: { select: { id: true, title: true, beliefStatement: true } } } });
  return idea ? NextResponse.json(idea) : NextResponse.json({ error: 'Idea not found' }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const body = await request.json();
  const allowed = ['coreBelief', 'angle', 'who', 'pain', 'why', 'strongIdea', 'rawText', 'title'];
  const data = Object.fromEntries(Object.entries(body).filter(([key]) => allowed.includes(key)));
  const idea = await getPrisma().idea.update({ where: { id: params.id }, data });
  return NextResponse.json(idea);
}
