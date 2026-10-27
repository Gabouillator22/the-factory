import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { readPrompt, parseJson, cleanDashes } from '../../../../lib/writing/layers';
import { lintScript } from '../../../../lib/writing/lint';

export async function POST(r: NextRequest) {
  try {
    const { pieceId, text } = await r.json(); const db: any = getPrisma();
    const p = pieceId ? await db.piece.findUnique({ where: { id: pieceId }, include: { idea: true } }) : null;
    if (pieceId && !p) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const piece = { title: p?.title || '', angle: p?.angle || p?.idea?.angle || '', who: p?.who || p?.idea?.who || '', pain: p?.pain || p?.idea?.pain || '', why: p?.why || p?.idea?.why || '', notes: text || '', source: String(p?.idea?.rawText || '').slice(0, 1500), platforms: p?.platform || [] };
    const library = await db.hook.findMany({ where: p?.hook?.type ? { type: p.hook.type } : {}, orderBy: { usesCount: 'desc' }, take: 8 });
    const out = await runClaude({ model: 'sonnet', agentName: 'hook-engine', trigger: 'hook-engine', inputRef: { pieceId: pieceId || null }, system: `${readPrompt('agents/hook-engine.md')}\n\n=====\n\n${readPrompt('core/ai-tells.md')}`, prompt: `PIECE: ${JSON.stringify(piece)}\nLIBRARY_HOOKS (style references, fill every bracket):\n${library.map((h: any) => `- ${h.text}`).join('\n')}\n\nReturn only a JSON array of 5 objects {text, pattern, score}.` });
    const parsed = parseJson(out.text); const list: any[] = Array.isArray(parsed) ? parsed : parsed.hooks || parsed.variants || [];
    const variants = list.map((x) => ({ text: cleanDashes(String(x.text || x.hook || '')), type: String(x.pattern || x.type || 'hook'), score: Number(x.score) || 0 })).filter((v) => v.text && !lintScript({ script: v.text, wordRange: [1, 99], format: 'hook' }).errors.length).slice(0, 5);
    return NextResponse.json({ variants });
  } catch (e) { const msg = String(e); return NextResponse.json({ error: msg }, { status: msg.includes('quota') || msg.includes('Budget') ? 429 : 500 }); }
}
