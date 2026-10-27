import { NextRequest, NextResponse } from 'next/server';
import { runWritingPipeline } from '../../../../lib/writing/pipeline';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await runWritingPipeline({ pieceId: String(body.pieceId || ''), structureLibId: body.structureLibId, hookId: body.hookId || body.hookIds?.[0], ctaId: body.ctaId, modelId: typeof body.modelId === 'string' ? body.modelId : undefined, agentName: typeof body.agentName === 'string' ? body.agentName : undefined, dryRun: Boolean(body.dryRun) });
    return NextResponse.json(result);
  } catch (error) {
    const message = String(error);
    return NextResponse.json({ error: message }, { status: message.includes('Budget') || message.includes('disabled') ? 429 : message.includes('not found') ? 404 : 500 });
  }
}
