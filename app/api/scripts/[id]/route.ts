import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const payload = await request.json();
  const data: Record<string, unknown> = {};
  if ('body' in payload) {
    if (typeof payload.body !== 'string') return NextResponse.json({ error: 'body must be text' }, { status: 400 });
    const words = payload.body.trim().split(/\s+/).filter(Boolean).length;
    data.body = payload.body; data.wordCount = words; data.estDurationS = Math.round(words / 2.5);
  }
  if ('frameText' in payload) {
    if (typeof payload.frameText !== 'string') return NextResponse.json({ error: 'frameText must be text' }, { status: 400 });
    data.frameText = payload.frameText;
    const existing = await getPrisma().script.findUnique({ where: { id: params.id }, select: { frame: true } });
    if (!existing) return NextResponse.json({ error: 'Script not found' }, { status: 404 });
    if (existing.frame && typeof existing.frame === 'object') data.frame = { ...(existing.frame as Record<string, unknown>), editedByUser: true };
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: 'body or frameText required' }, { status: 400 });
  return NextResponse.json(await getPrisma().script.update({ where: { id: params.id }, data }));
}
