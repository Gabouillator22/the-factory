import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { isKind, listFormats, slugify } from '../../../../lib/formats';
import { platforms } from '../../../../lib/validation';

export const dynamic = 'force-dynamic';

// Formats with how many pieces use each one (so the UI can warn before a delete).
export async function GET(request: NextRequest) {
  const db: any = getPrisma();
  const includeArchived = request.nextUrl.searchParams.get('archived') === '1';
  const formats = await listFormats(includeArchived);
  const counts: Array<{ platform: string; format: string; n: number }> = await db.$queryRaw`SELECT unnest(platform)::text AS platform, format, count(*)::int AS n FROM pieces WHERE deleted_at IS NULL GROUP BY 1, 2`;
  const usage = new Map(counts.map((c) => [`${c.platform}:${c.format}`, c.n]));
  return NextResponse.json({ formats: formats.map((f) => ({ ...f, pieceCount: usage.get(`${f.platform}:${f.slug}`) || 0 })) });
}

export async function POST(request: NextRequest) {
  try {
    const db: any = getPrisma();
    const body = await request.json();
    const platform = String(body.platform || '');
    const label = String(body.label || '').trim();
    const kind = isKind(body.kind) ? String(body.kind) : 'reel';
    if (!platforms.includes(platform as any)) return NextResponse.json({ error: 'Invalid platform' }, { status: 400 });
    if (!label || label.length > 60) return NextResponse.json({ error: 'Give the format a name (60 characters max)' }, { status: 400 });
    const slug = slugify(label);
    if (!slug) return NextResponse.json({ error: 'The name needs letters or numbers' }, { status: 400 });
    const existing = await db.contentFormat.findUnique({ where: { platform_slug: { platform, slug } } });
    if (existing && !existing.archived) return NextResponse.json({ error: `"${existing.label}" already exists on ${platform}` }, { status: 409 });
    const last = await db.contentFormat.findFirst({ where: { platform }, orderBy: { position: 'desc' } });
    const format = existing
      ? await db.contentFormat.update({ where: { id: existing.id }, data: { archived: false, label, kind } }) // re-adding an archived format restores it
      : await db.contentFormat.create({ data: { platform, slug, label, kind, position: (last?.position || 0) + 1 } });
    return NextResponse.json({ format }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
