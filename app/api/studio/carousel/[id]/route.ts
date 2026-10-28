import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { ensureDesign, getBundle } from '../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const bundle = await getBundle(params.id);
  return bundle ? NextResponse.json(bundle) : NextResponse.json({ error: 'Carousel not found' }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const db: any = getPrisma();
    const data: Record<string, unknown> = {};
    if (typeof body.title === 'string') data.title = body.title;
    if (typeof body.caption === 'string') data.caption = body.caption;
    if (typeof body.aspect === 'string') data.aspect = body.aspect;
    if (Object.keys(data).length) await db.carousel.update({ where: { id: params.id }, data });
    if (typeof body.brief === 'string' || typeof body.soulId === 'string') {
      const design = await ensureDesign(params.id);
      const spec: any = { ...(design.spec || {}) };
      if (typeof body.brief === 'string') spec.brief = body.brief;
      if (typeof body.soulId === 'string') spec.soulId = body.soulId.trim();
      await db.designSystem.update({ where: { id: design.id }, data: { spec, version: design.version + 1 } });
    }
    return NextResponse.json(await getBundle(params.id));
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
