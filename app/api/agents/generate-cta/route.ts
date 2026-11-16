import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { buildRulesLayer } from '../../../../lib/writing/prompt';
import { parseJson, readPrompt } from '../../../../lib/writing/layers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json(); const pieceId = String(body.pieceId || ''); if (!pieceId) return NextResponse.json({ error: 'pieceId is required' }, { status: 400 });
    const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: pieceId } }); if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const hooks = Array.isArray(piece.hookCandidatesJson) ? (piece.hookCandidatesJson as any[]).map((h) => h.text).filter(Boolean) : [];
    const system = `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n${readPrompt('agents/cta-agent.md')}`;
    const result = await runClaude({ model: 'sonnet', agentName: 'cta-agent', trigger: 'generate-cta', inputRef: { pieceId }, system, prompt: `FRAME:\n${JSON.stringify(piece.coreIdea || {})}\n\nHOOKS:\n${hooks.join('\n')}\n\nReturn the CTA choice JSON.`, temperature: 0.5, maxTokens: 900 });
    const parsed: any = parseJson(result.text);
    const kind = String(parsed.kind || 'general');
    const keyword = String(parsed.keyword || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const text = String(parsed.text || '').trim();
    if (!text) return NextResponse.json({ error: 'The CTA agent returned no usable wording.' }, { status: 502 });
    const cta = await db.cta.create({ data: { id: `cta_ai_${randomUUID()}`, name: text.slice(0, 60), kind, keyword: keyword || null, text, promise: String(parsed.promise || '').trim() || null, active: true } });
    await db.piece.update({ where: { id: pieceId }, data: { ctaId: cta.id, ctaText: text } });
    return NextResponse.json({ cta, reason: String(parsed.reason || ''), runId: result.runId });
  } catch (error) { const message = String(error); return NextResponse.json({ error: message }, { status: message.includes('Budget') || message.includes('disabled') ? 429 : 500 }); }
}
