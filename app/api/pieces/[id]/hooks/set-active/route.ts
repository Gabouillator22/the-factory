import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { cleanDashes } from '../../../../../../lib/writing/layers';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json(); const hookText = cleanDashes(String(body.hookText || '').trim());
    if (!hookText || hookText.length > 400) return NextResponse.json({ error: 'Pick a hook under 400 characters.' }, { status: 400 });
    const db: any = getPrisma(); await db.piece.update({ where: { id: params.id }, data: { hookText } });
    return NextResponse.json({ hookText });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
