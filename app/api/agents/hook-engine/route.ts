import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { readPrompt, parseJson, cleanDashes } from '../../../../lib/writing/layers';
import { lintScript } from '../../../../lib/writing/lint';
import { buildRulesLayer } from '../../../../lib/writing/prompt';

export async function POST(r: NextRequest) {
  try {
    const { pieceId, text, replaceLinked = false } = await r.json(); const db: any = getPrisma();
    const p = pieceId ? await db.piece.findUnique({ where: { id: pieceId }, include: { idea: true } }) : null;
    if (pieceId && !p) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const piece = { title: p?.title || '', angle: p?.angle || p?.idea?.angle || '', who: p?.who || p?.idea?.who || '', pain: p?.pain || p?.idea?.pain || '', why: p?.why || p?.idea?.why || '', notes: text || '', source: String(p?.idea?.rawText || '').slice(0, 1500), platforms: p?.platform || [] };
    const library = await db.hook.findMany({ where: p?.hook?.type ? { type: p.hook.type } : {}, orderBy: { usesCount: 'desc' }, take: 8 });
    const out = await runClaude({ model: 'sonnet', agentName: 'hook-engine', trigger: 'hook-engine', inputRef: { pieceId: pieceId || null }, system: `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n${readPrompt('agents/hook-engine.md')}`, prompt: `PIECE: ${JSON.stringify(piece)}\nLIBRARY_HOOKS (style references, fill every bracket):\n${library.map((h: any) => `- ${h.text}`).join('\n')}\n\nReturn only a JSON array of 5 objects {text, pattern, score}.` });
    const parsed = parseJson(out.text); const list: any[] = Array.isArray(parsed) ? parsed : parsed.hooks || parsed.variants || [];
    let variants = list.map((x) => ({ text: cleanDashes(String(x.text || x.hook || '').trim()), type: String(x.pattern || x.type || 'hook'), score: Number(x.score) || 0 })).filter((v) => v.text && !lintScript({ script: v.text, wordRange: [1, 99], format: 'hook', inputText: `${piece.title} ${piece.angle} ${piece.who} ${piece.pain}` }).errors.length).slice(0, 5);
    if (replaceLinked) {
      if (!pieceId || !p) return NextResponse.json({ error: 'A piece is required to replace its hooks' }, { status: 400 });
      if (variants.length < 1) return NextResponse.json({ error: 'The hook engine returned no usable hooks. Your current hooks were left unchanged.' }, { status: 502 });
      const saved = await db.$transaction(async (tx: any) => {
        const hooks = await Promise.all(variants.slice(0, 3).map((variant) => tx.hook.create({ data: { text: variant.text, type: variant.type, source: 'hook-engine', sourceRef: pieceId, tags: ['generated'], placeholders: [], isTemplate: false } })));
        await tx.$executeRaw`DELETE FROM piece_hooks WHERE piece_id=${pieceId}`;
        for (let i = 0; i < hooks.length; i++) await tx.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${pieceId},${hooks[i].id},${i})`;
        const candidates = hooks.map((hook: any, i: number) => ({ hookId: hook.id, text: hook.text, isTemplate: false, pattern: variants[i].type, score: variants[i].score }));
        await tx.piece.update({ where: { id: pieceId }, data: { hookId: hooks[0].id, hookText: hooks[0].text, hookCandidatesJson: candidates } });
        return hooks.map((hook: any, i: number) => ({ hookId: hook.id, text: hook.text, type: variants[i].type, score: variants[i].score }));
      });
      variants = saved as any;
    }
    return NextResponse.json({ variants });
  } catch (e) { const msg = String(e); return NextResponse.json({ error: msg }, { status: msg.includes('quota') || msg.includes('Budget') ? 429 : 500 }); }
}
