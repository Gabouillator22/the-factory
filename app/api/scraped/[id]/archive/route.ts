import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const result = await getPrisma().scrapedPost.updateMany({ where: { id: params.id, deletedAt: null }, data: { deletedAt: new Date() } });
  return result.count ? NextResponse.json({ ok: true, archived: true }) : NextResponse.json({ error: 'Scraped post not found or already archived' }, { status: 404 });
}
