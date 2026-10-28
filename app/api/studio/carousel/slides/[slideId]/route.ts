import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { moveSlide } from '../../../../../../lib/studio/carousel';

export async function PATCH(request: NextRequest, { params }: { params: { slideId: string } }) {
  try {
    const body = await request.json();
    const db: any = getPrisma();
    const data: Record<string, unknown> = {};
    for (const key of ['headline', 'body', 'beat', 'layoutNotes', 'mode']) if (typeof body[key] === 'string') data[key] = body[key];
    if (typeof body.locked === 'boolean') data.locked = body.locked;
    const slide = Object.keys(data).length ? await db.slide.update({ where: { id: params.slideId }, data }) : await db.slide.findUnique({ where: { id: params.slideId } });
    if (body.move === -1 || body.move === 1) await moveSlide(params.slideId, body.move);
    return NextResponse.json(slide);
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
