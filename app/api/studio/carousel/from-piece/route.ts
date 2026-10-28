import { NextRequest, NextResponse } from 'next/server';
import { carouselFromPiece } from '../../../../../lib/studio/carousel';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const { pieceId } = await request.json();
    if (!pieceId) return NextResponse.json({ error: 'pieceId required' }, { status: 400 });
    return NextResponse.json(await carouselFromPiece(String(pieceId), request.nextUrl.origin));
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
