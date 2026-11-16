import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { lintScript } from '../../../../lib/writing/lint';
import { buildRulesLayer } from '../../../../lib/writing/prompt';
import { parseJson, cleanDashes, readPrompt } from '../../../../lib/writing/layers';
import { fillHookTemplate } from '../../../../lib/writing/hooks';

// A hook with brackets/placeholders/trailing ellipsis is a template to fill, not a finished line —
// same check pipeline.ts uses so a linked template is treated the same way in both places.
const isTemplate = (text: string, flag?: boolean) => Boolean(flag || /(…|\.\.\.)\s*$|\bbut\s*$/i.test(text.trim()) || /\[[^\]]*\]|\(insert|\([^)]{1,40}\)|\bX\b|#|_{3,}/.test(text));

type Option = { text: string; pattern: string; score: number };
type Variant = { text: string; type: string; score: number; templateText: string; options: Option[] };

const freeformSchema = { type: 'object', additionalProperties: false, properties: { drafts: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { text: { type: 'string' }, pattern: { type: 'string' }, score: { type: 'number' } }, required: ['text', 'pattern', 'score'] } }, cta: { type: 'object', additionalProperties: false, properties: { keyword: { type: 'string' }, promise: { type: 'string' } }, required: ['keyword', 'promise'] } }, required: ['drafts', 'cta'] };

export async function POST(request: NextRequest) {
  try {
    const body = await request.json(); const pieceId = String(body.pieceId || ''); if (!pieceId) return NextResponse.json({ error: 'pieceId is required' }, { status: 400 });
    const db: any = getPrisma(); const piece = await db.piece.findUnique({ where: { id: pieceId }, include: { idea: true, hook: true, cta: { include: { resource: true } } } }); if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    // The frame (bullet points) is the main idea when it exists; otherwise the hooks come from the brief alone.
    const coreIdea: any = piece.coreIdea || {};
    const linkedHooks: Array<{ id: string; text: string; is_template: boolean }> = await db.$queryRaw`SELECT h.id,h.text,h.is_template FROM piece_hooks ph JOIN hooks h ON h.id = ph.hook_id WHERE ph.piece_id = ${pieceId} ORDER BY ph.position`;
    const generatedHookIds = new Set((Array.isArray(piece.hookCandidatesJson) ? piece.hookCandidatesJson : []).map((candidate: any) => candidate.hookId));
    // Some older source templates were stored with is_template=false. The piece association is authoritative.
    const templates = linkedHooks.filter((hook) => !generatedHookIds.has(hook.id)).slice(0, 3);
    const context = { title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, why: piece.why || piece.idea?.why, notes: piece.notesText, frame: coreIdea };
    const inScope = (text: string, templateText: string) => !lintScript({ script: text, wordRange: [1, 99], format: 'hook', inputText: JSON.stringify(coreIdea) + ' ' + templateText }).errors.length;

    let variants: Variant[] = [];
    let fillRunIds: string[] = [];
    if (templates.length) {
      // Each linked template gets its OWN fill call (the same fillHookTemplate the script pipeline uses):
      // the template text IS what gets filled, not just context the model may or may not follow.
      const filled = await Promise.all(templates.map(async (tpl, index) => {
        const result = await fillHookTemplate({ id: tpl.id, text: tpl.text, isTemplate: isTemplate(tpl.text, tpl.is_template) }, context, 'generate-hooks:staged', index);
        fillRunIds = fillRunIds.concat(result.calls);
        const options: Option[] = (result.options?.length ? result.options : [{ text: result.text, pattern: result.pattern || 'hook', score: Number(result.score) || 0 }]).map((o) => ({ text: cleanDashes(o.text.trim()), pattern: o.pattern || 'hook', score: Number(o.score) || 0 }));
        return { text: result.text, type: result.pattern || 'hook', score: Number(result.score) || 0, templateText: tpl.text, options };
      }));
      variants = filled.filter((item) => item.text && item.text.trim());
    }
    let ctaFromFree: { keyword?: string; promise?: string } | undefined;
    if (variants.length < 3) {
      // Pad remaining slots with free-form hook-engine generation. AI alone isn't reliable enough to
      // pick a single "best" hook, so each slot gets 3 genuinely different drafts and Gabriel picks
      // by hand (same reasoning as fillHookTemplate's options for the template path above).
      const library = await db.hook.findMany({ where: { isTemplate: false }, select: { text: true }, take: 8 });
      const system = `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n${readPrompt('agents/hook-engine.md')}\n\nUse the frame bullets (or the brief if no frame) as the primary substance. Never invent facts, numbers, clients, results, or tools.`;
      const needed = 3 - variants.length;
      const pieceJson = JSON.stringify({ title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, why: piece.why || piece.idea?.why, notes: piece.notesText });
      const freeResults = await Promise.all(Array.from({ length: needed }, async (_, slot) => {
        const result = await runClaude({ model: 'sonnet', agentName: 'hook-engine', trigger: 'generate-hooks:staged', inputRef: { pieceId, coreIdeaVersion: piece.coreIdeaVersion, slot }, system, prompt: `PIECE: ${pieceJson}\n\nFRAME (bullet points, the main idea; may be empty):\n${JSON.stringify(coreIdea)}\n\nLIBRARY HOOKS (style only):\n${library.map((hook: any) => `- ${hook.text}`).join('\n')}\n\nWrite 3 genuinely different, each independently usable hooks for this ONE slot (different angles/patterns, not a best-and-two-weaker-filler drafts). Each is ONE sentence of 10 to 20 words, spoken, no setup sentence. Return { "drafts": [{"text":string,"pattern":string,"score":number}] (exactly 3), "cta": {"keyword":string,"promise":string} } — the cta object is only used if no existing CTA is supplied, return it anyway (empty strings if nothing fits).`, jsonSchema: freeformSchema, temperature: 0.85, maxTokens: 1400 });
        return { runId: result.runId, parsed: parseJson(result.text) };
      }));
      for (const { runId, parsed } of freeResults) {
        fillRunIds.push(runId);
        if (!ctaFromFree && parsed?.cta?.keyword) ctaFromFree = parsed.cta;
        const drafts: any[] = Array.isArray(parsed?.drafts) ? parsed.drafts : [];
        const options: Option[] = drafts.map((item: any) => ({ text: cleanDashes(String(item.text || item.hook || '').trim()), pattern: String(item.pattern || item.type || 'hook'), score: Number(item.score) || 0 })).filter((o) => o.text);
        const cleanOptions = options.filter((o) => o.text.split(/\s+/).length <= 24 && inScope(o.text, ''));
        const pool = cleanOptions.length ? cleanOptions : options;
        if (!pool.length) continue;
        const best = [...pool].sort((a, b) => b.score - a.score)[0];
        variants.push({ text: best.text, type: best.pattern, score: best.score, templateText: '', options: pool });
        if (variants.length >= 3) break;
      }
    }
    // Final pass: drop any option that doesn't clear the real lint rules, and if the default pick
    // got dropped, fall back to the first option that survived.
    variants = variants.map((item) => {
      const options = item.options.filter((o) => (item.templateText || o.text.split(/\s+/).length <= 24) && inScope(o.text, item.templateText));
      const picked = options.find((o) => o.text === item.text) || options[0];
      return picked ? { ...item, text: picked.text, options } : null;
    }).filter((item): item is Variant => Boolean(item)).slice(0, 3);
    if (!variants.length) return NextResponse.json({ error: 'The hook engine returned no usable hooks. Existing hooks were left unchanged.' }, { status: 502 });
    const suggestedCta = piece.cta ? { keyword: piece.cta.keyword || '', promise: piece.cta.promise || '' } : { keyword: String(ctaFromFree?.keyword || coreIdea.cta_keyword || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), promise: String(ctaFromFree?.promise || coreIdea.cta_promise || '') };
    const saved = await db.$transaction(async (tx: any) => {
      const hooks = await Promise.all(variants.map((variant) => tx.hook.create({ data: { text: variant.text, type: variant.type, source: 'staged-hook-engine', sourceRef: pieceId, tags: ['generated'], placeholders: [], isTemplate: false } })));
      const candidates = hooks.map((hook: any, index: number) => ({ hookId: hook.id, text: hook.text, template: variants[index].templateText, isTemplate: false, pattern: variants[index].type, score: variants[index].score, options: variants[index].options }));
      const ctaText = piece.cta?.text || (suggestedCta.keyword && suggestedCta.promise ? `Comment "${suggestedCta.keyword}" and I'll send you the exact ${suggestedCta.promise.replace(/^(the|a|an|exact)\s+/i, '').replace(/[.\s]+$/, '')}.` : piece.ctaText || null);
      const updated = await tx.piece.update({ where: { id: pieceId }, data: { hookId: hooks[0].id, hookText: hooks[0].text, hookCandidatesJson: candidates, ctaText, ctaId: piece.ctaId || null, hooksIdeaVersion: piece.coreIdeaVersion, hooksGeneratedAt: new Date() } });
      return { hooks, candidates, ctaText, updated };
    });
    return NextResponse.json({ ...saved, coreIdeaVersion: piece.coreIdeaVersion, runIds: fillRunIds });
  } catch (error) { const message = String(error); return NextResponse.json({ error: message }, { status: message.includes('Budget') || message.includes('disabled') ? 429 : message.includes('not found') ? 404 : 500 });
  }
}
