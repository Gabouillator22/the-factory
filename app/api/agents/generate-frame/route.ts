import { NextRequest, NextResponse } from 'next/server';
import { generateCoreIdea } from '../../../../lib/writing/core-idea';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (typeof body.pieceId !== 'string') return NextResponse.json({ error: 'Talking frames moved to the independent core-idea stage. pieceId is required.' }, { status: 410 });
    const result = await generateCoreIdea({ pieceId: body.pieceId, instruction: 'Migrate the useful ideas from the legacy talking frame into the core idea. Do not write a script.' });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: message.includes('not found') ? 404 : message.includes('Budget') || message.includes('disabled') ? 429 : 500 });
  }
}
