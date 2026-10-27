import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { runClaude } from '../../../../../../lib/anthropic';
import { parseJson, cleanDashes } from '../../../../../../lib/writing/layers';
import { lintScript } from '../../../../../../lib/writing/lint';

const schema = { type: 'object', additionalProperties: false, properties: { hook: { type: 'string' }, pattern: { type: 'string' }, adapted: { type: 'boolean' }, fits: { type: 'boolean' }, note: { type: 'string' }, alternatives: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { hook: { type: 'string' }, pattern: { type: 'string' } }, required: ['hook', 'pattern'] } } }, required: ['hook', 'pattern', 'adapted', 'fits', 'note', 'alternatives'] };

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({})); const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: params.id }, include: { hook: true, idea: true, pillar: { select: { enrichment: true } } } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    const linkedHookIds: string[] = Array.isArray(body.hookIds) && body.hookIds.length ? body.hookIds.map(String) : piece.hookId ? [piece.hookId] : [];
    if (!linkedHookIds.length) return NextResponse.json({ error: 'Link at least one hook template first.' }, { status: 400 });
    const hooks = await db.hook.findMany({ where: { id: { in: linkedHookIds } } });
    const context = { title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, notes: piece.notesText, pillar_thesis: piece.pillar?.enrichment?.thesis };
    const system = fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8') + '\n\n=====\n\n' + fs.readFileSync(path.join(process.cwd(), 'prompts/agents/hook-filler.md'), 'utf8');
    const candidates: any[] = [];
    for (const hook of hooks) {
      const fill = async (reason = '') => { const out = await runClaude({ model: 'sonnet', agentName: 'hook-filler', trigger: 'hooks-fill', inputRef: { pieceId: piece.id, hookId: hook.id, retry: Boolean(reason) }, prompt: `TEMPLATE: ${hook.text}\nPIECE:\n${JSON.stringify(context)}${reason}`, system, jsonSchema: schema, temperature: .6, maxTokens: 1200 }); return parseJson(out.text); };
      let filled = await fill(); let check = lintScript({ script: filled.hook || '', wordRange: [1, 99], format: 'hook' });
      if (check.errors.length) { filled = await fill(`\nPREVIOUS ATTEMPT REJECTED: ${check.errors.map((e: any) => e.message).join(' ')}`); }
      const picks = [{ hook: cleanDashes(String(filled.hook || '').trim()), pattern: String(filled.pattern || 'direct') }];
      for (const alt of (filled.alternatives || []).slice(0, 1)) picks.push({ hook: cleanDashes(String(alt.hook || '').trim()), pattern: String(alt.pattern || 'alt') });
      candidates.push({ template_hook_id: hook.id, template: hook.text, filled: picks, fits: filled.fits !== false, note: filled.note || '' });
    }
    const activeHook = candidates[0]?.filled[0]?.hook || piece.hookText || hooks[0]?.text;
    const updated = await db.piece.update({ where: { id: piece.id }, data: { hookCandidatesJson: candidates, hookText: activeHook } });
    return NextResponse.json({ candidates, activeHook: updated.hookText });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
