import { NextRequest, NextResponse } from 'next/server';
import { askDirector } from '../../../../../../lib/studio/director';
import { getBundle } from '../../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { message, slideId } = await request.json();
    if (!String(message || '').trim()) return NextResponse.json({ error: 'Message required' }, { status: 400 });
    await askDirector(params.id, String(message).trim(), slideId ? String(slideId) : undefined);
    return NextResponse.json({ chat: (await getBundle(params.id))?.chat || [] });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 502 }); }
}
