import { NextRequest, NextResponse } from 'next/server';
import { addSlide } from '../../../../../../lib/studio/carousel';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await addSlide(params.id, body), { status: 201 });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
