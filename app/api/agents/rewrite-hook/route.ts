import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { readPrompt, parseJson, cleanDashes } from '../../../../lib/writing/layers';
import { buildRulesLayer } from '../../../../lib/writing/prompt';

export async function POST(r: NextRequest) {
  try {
    const { pieceId, instruction = 'more direct' } = await r.json(); const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: pieceId }, include: { idea: true } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const out = await runClaude({ model: 'sonnet', agentName: 'hook-rewriter', trigger: 'rewrite-hook', inputRef: { pieceId }, system: `${buildRulesLayer('instagram-reel-writer')}\n\n=====\n\n# TASK (rewrite one hook)\nYou rewrite ONE hook for Gabriel's short-form video following his instruction. Rules: 17 to 30 words, 1 to 2 sentences, a claim plus stakes or a promise, active voice, "you" for the viewer, the core claim of the angle in concrete words, no invented numbers or results, no em dashes, no banned words. Return JSON only: {"hookText": string}.`, prompt: `INSTRUCTION: ${instruction}\nTITLE: ${piece.title || ''}\nANGLE: ${piece.angle || piece.idea?.angle || ''}\nCURRENT HOOK: ${piece.hookText || ''}` });
    const parsed = parseJson(out.text); const hookText = cleanDashes(String(parsed.hookText || '').trim());
    if (!hookText) return NextResponse.json({ error: 'The agent returned no hook' }, { status: 502 });
    return NextResponse.json({ piece: await db.piece.update({ where: { id: pieceId }, data: { hookText } }) });
  } catch (e) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
