import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { isKind } from '../../../../../lib/formats';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db: any = getPrisma();
    const body = await request.json();
    const data: Record<string, unknown> = {};
    if (typeof body.label === 'string' && body.label.trim()) data.label = body.label.trim().slice(0, 60);
    if (isKind(body.kind)) data.kind = body.kind;
    if (typeof body.archived === 'boolean') data.archived = body.archived;
    if (typeof body.position === 'number') data.position = body.position;
    return NextResponse.json({ format: await db.contentFormat.update({ where: { id: params.id }, data }) });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}

// Deleting a format that pieces still use would orphan them, so it is refused with the count and the UI
// offers to archive instead (hidden from every list and goal, existing pieces untouched). An unused
// format is removed for real together with its goal targets.
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db: any = getPrisma();
    const format = await db.contentFormat.findUnique({ where: { id: params.id } });
    if (!format) return NextResponse.json({ error: 'Format not found' }, { status: 404 });
    const [{ n }]: Array<{ n: number }> = await db.$queryRaw`SELECT count(*)::int AS n FROM pieces WHERE deleted_at IS NULL AND format = ${format.slug} AND ${format.platform}::"Platform" = ANY(platform)`;
    if (n > 0) return NextResponse.json({ error: `${n} piece${n === 1 ? '' : 's'} still use${n === 1 ? 's' : ''} this format`, pieceCount: n }, { status: 409 });
    await db.productionGoal.deleteMany({ where: { platform: format.platform, format: format.slug } });
    await db.contentFormat.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
