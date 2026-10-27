import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const post = await getPrisma().scrapedPost.findUnique({ where: { id: params.id }, include: { competitor: true, transcript: true } });
  return post ? NextResponse.json(post) : NextResponse.json({ error: 'Scraped post not found' }, { status: 404 });
}
