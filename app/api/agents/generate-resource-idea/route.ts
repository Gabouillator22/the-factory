import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { buildRulesLayer } from '../../../../lib/writing/prompt';
import { parseJson, readPrompt } from '../../../../lib/writing/layers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json(); const pieceId = String(body.pieceId || ''); if (!pieceId) return NextResponse.json({ error: 'pieceId is required' }, { status: 400 });
    const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: pieceId }, include: { cta: true } }); if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    if (!piece.coreIdea) return NextResponse.json({ error: 'Generate the frame (bullet points) first, the resource idea is built from it.' }, { status: 409 });
    const system = `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n${readPrompt('agents/resource-idea.md')}`;
    const result = await runClaude({ model: 'sonnet', agentName: 'resource-idea', trigger: 'generate-resource-idea', inputRef: { pieceId }, system, prompt: `FRAME:\n${JSON.stringify(piece.coreIdea)}\n\nCURRENT CTA: ${piece.cta?.text || piece.ctaText || '(none yet)'}\n\nReturn resource ideas JSON.`, temperature: 0.6, maxTokens: 1200 });
    const parsed: any = parseJson(result.text);
    const ideas = (Array.isArray(parsed.ideas) ? parsed.ideas : []).map((item: any) => ({ kind: String(item.kind || 'pdf'), name: String(item.name || '').trim(), description: String(item.description || '').trim(), keyword: String(item.keyword || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() })).filter((item: any) => item.name).slice(0, 4);
    if (!ideas.length) return NextResponse.json({ error: 'No usable resource ideas came back.' }, { status: 502 });
    return NextResponse.json({ ideas, runId: result.runId });
  } catch (error) { const message = String(error); return NextResponse.json({ error: message }, { status: message.includes('Budget') || message.includes('disabled') ? 429 : 500 }); }
}
