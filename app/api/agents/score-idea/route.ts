import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { ICP_SHORT, parseJson } from '../../../../lib/writing/layers';

const system = `Score a content idea for Gabriel from 0 to 100. ${ICP_SHORT}
Criteria (each 0 to 25): (1) stops the scroll for that owner, (2) concrete outcome in their terms (time, leads, money, simplicity), (3) applicable by them quickly, (4) fresh angle Gabriel can own. Be harsh: 50 is average.
Return JSON only: {"score": number 0-100, "suggestedDestiny": "new_pillar"|"produce"|"park"|"kill", "reason": string}. new_pillar = a core idea that can feed many contents; produce = a good standalone piece.`;

export async function POST(r: NextRequest) {
  try {
    const { ideaId, pieceId } = await r.json(); const db: any = getPrisma();
    if (pieceId) {
      const piece = await db.piece.findUnique({ where: { id: pieceId } });
      if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
      const out = await runClaude({ model: 'haiku', agentName: 'score-idea', trigger: 'score-idea', inputRef: { pieceId }, system, prompt: `title: ${piece.title || ''}\nangle: ${piece.angle || ''}\nnotes: ${String(piece.notesText || '').slice(0, 1500)}` });
      const parsed = parseJson(out.text); const score = Math.max(0, Math.min(100, Number(parsed.score) || 0));
      const updated = await db.piece.update({ where: { id: pieceId }, data: { qualityScore: score } });
      return NextResponse.json({ piece: updated, result: parsed });
    }
    const idea = await db.idea.findUnique({ where: { id: ideaId } });
    if (!idea) return NextResponse.json({ error: 'Idea not found' }, { status: 404 });
    const out = await runClaude({ model: 'haiku', agentName: 'score-idea', trigger: 'score-idea', inputRef: { ideaId }, system, prompt: `title: ${idea.title}\nrawText: ${idea.rawText || ''}` });
    const parsed = parseJson(out.text);
    const updated = await db.idea.update({ where: { id: ideaId }, data: { score: Math.max(0, Math.min(100, Number(parsed.score) || 0)), suggestedDestiny: parsed.suggestedDestiny } });
    return NextResponse.json({ idea: updated, result: parsed });
  } catch (e) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
