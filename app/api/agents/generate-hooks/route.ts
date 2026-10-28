import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { lintScript } from '../../../../lib/writing/lint';
import { buildRulesLayer } from '../../../../lib/writing/prompt';
import { parseJson, cleanDashes, readPrompt } from '../../../../lib/writing/layers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json(); const pieceId = String(body.pieceId || ''); if (!pieceId) return NextResponse.json({ error: 'pieceId is required' }, { status: 400 });
    const db: any = getPrisma(); const piece = await db.piece.findUnique({ where: { id: pieceId }, include: { idea: true, hook: true, cta: { include: { resource: true } } } }); if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const coreIdea: any = piece.coreIdea; if (!coreIdea) return NextResponse.json({ error: 'Generate or write the core idea before generating hooks.', code: 'core_idea_required' }, { status: 409 });
    const library = await db.hook.findMany({ where: { isTemplate: false }, select: { text: true }, take: 8 });
    const system = `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n${readPrompt('agents/hook-engine.md')}\n\nUse the core idea as the primary substance. Never invent facts, numbers, clients, results, or tools.`;
    const result = await runClaude({ model: 'sonnet', agentName: 'hook-engine', trigger: 'generate-hooks:staged', inputRef: { pieceId, coreIdeaVersion: piece.coreIdeaVersion }, system, prompt: `PIECE: ${JSON.stringify({ title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, why: piece.why || piece.idea?.why, notes: piece.notesText })}\n\nCORE IDEA:\n${JSON.stringify(coreIdea)}\n\nLIBRARY HOOKS (style only):\n${library.map((hook: any) => `- ${hook.text}`).join('\n')}\n\nReturn up to 3 distinct hook objects as a JSON array: [{"text":string,"pattern":string,"score":number}]. Then return a CTA object only if no existing CTA is supplied: {"keyword":string,"promise":string}.`, temperature: 0.8, maxTokens: 1800 });
    const parsed: any = parseJson(result.text); const list: any[] = Array.isArray(parsed) ? parsed : parsed.hooks || parsed.variants || []; const variants = list.map((item: any) => ({ text: cleanDashes(String(item.text || item.hook || '').trim()), type: String(item.pattern || item.type || 'hook'), score: Number(item.score) || 0 })).filter((item: any) => item.text && !lintScript({ script: item.text, wordRange: [1, 99], format: 'hook', inputText: JSON.stringify(coreIdea) }).errors.length).slice(0, 3);
    if (!variants.length) return NextResponse.json({ error: 'The hook engine returned no usable hooks. Existing hooks were left unchanged.' }, { status: 502 });
    const suggestedCta = piece.cta ? { keyword: piece.cta.keyword || '', promise: piece.cta.promise || '' } : { keyword: String(parsed?.cta?.keyword || coreIdea.cta_keyword || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), promise: String(parsed?.cta?.promise || coreIdea.cta_promise || '') };
    const saved = await db.$transaction(async (tx: any) => {
      const hooks = await Promise.all(variants.map((variant) => tx.hook.create({ data: { text: variant.text, type: variant.type, source: 'staged-hook-engine', sourceRef: pieceId, tags: ['generated'], placeholders: [], isTemplate: false } })));
      const candidates = hooks.map((hook: any, index: number) => ({ hookId: hook.id, text: hook.text, isTemplate: false, pattern: variants[index].type, score: variants[index].score }));
      const ctaText = piece.cta?.text || (suggestedCta.keyword && suggestedCta.promise ? `Comment "${suggestedCta.keyword}" and I'll send you the exact ${suggestedCta.promise.replace(/^(the|a|an|exact)\s+/i, '').replace(/[.\s]+$/, '')}.` : piece.ctaText || null);
      const updated = await tx.piece.update({ where: { id: pieceId }, data: { hookId: hooks[0].id, hookText: hooks[0].text, hookCandidatesJson: candidates, ctaText, ctaId: piece.ctaId || null, hooksIdeaVersion: piece.coreIdeaVersion, hooksGeneratedAt: new Date() } });
      return { hooks, candidates, ctaText, updated };
    });
    return NextResponse.json({ ...saved, coreIdeaVersion: piece.coreIdeaVersion, runId: result.runId });
  } catch (error) { const message = String(error); return NextResponse.json({ error: message }, { status: message.includes('Budget') || message.includes('disabled') ? 429 : message.includes('not found') ? 404 : 500 });
  }
}
