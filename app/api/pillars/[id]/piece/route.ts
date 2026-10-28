import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { assertCompatibleFormat, parseFormat, parsePlatforms } from '../../../../../lib/validation';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try { const body = await request.json(); const db = getPrisma(); const pillar = await db.pillar.findUnique({ where: { id: params.id } }); if (!pillar) return NextResponse.json({ error: 'Pillar not found' }, { status: 404 }); const platform = parsePlatforms(body.platform || 'instagram')[0]; const format = parseFormat(body.format || (platform === 'youtube' ? 'youtube_long' : platform === 'x' ? 'tweet' : platform === 'linkedin' ? 'linkedin_post' : 'short')); await assertCompatibleFormat(platform, format); const piece = await db.piece.create({ data: { title: pillar.title, angle: pillar.angle, who: pillar.icpSegment, format, platform: [platform], status: 'idea', pillarId: pillar.id, tags: [`pillar:${pillar.id}`], createdBy: 'human' } }); return NextResponse.json(piece, { status: 201 }); } catch (error) { return NextResponse.json({ error: String(error) }, { status: 400 }); }
}
