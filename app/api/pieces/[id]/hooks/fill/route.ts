import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../../lib/prisma';
import { runClaude } from '../../../../../../lib/anthropic';
import { parseJson, cleanDashes } from '../../../../../../lib/writing/layers';
import { lintScript } from '../../../../../../lib/writing/lint';

const schema = { type: 'object', additionalProperties: false, properties: { hook: { type: 'string' }, pattern: { type: 'string' }, adapted: { type: 'boolean' }, fits: { type: 'boolean' }, note: { type: 'string' }, alternatives: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { hook: { type: 'string' }, pattern: { type: 'string' } }, required: ['hook', 'pattern'] } } }, required: ['hook', 'pattern', 'adapted', 'fits', 'note', 'alternatives'] };

// One finished, piece-specific hook per linked template, in slot order (slot index = UI field index).
// A hook that is already finished (not a template) passes through unchanged, no AI call needed.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => ({})); const db: any = getPrisma();
    const piece = await db.piece.findUnique({ where: { id: params.id }, include: { idea: true, pillar: { select: { enrichment: true } } } });
    if (!piece) return NextResponse.json({ error: 'Piece not found' }, { status: 404 });
    let linkedHookIds: string[] = Array.isArray(body.hookIds) && body.hookIds.length ? body.hookIds.map(String) : [];
    if (!linkedHookIds.length) {
      const rows = await db.$queryRaw<Array<{ hook_id: string }>>`SELECT hook_id FROM piece_hooks WHERE piece_id = ${params.id} ORDER BY position`;
      linkedHookIds = rows.map((r: { hook_id: string }) => r.hook_id);
      if (!linkedHookIds.length && piece.hookId) linkedHookIds = [piece.hookId];
    }
    if (!linkedHookIds.length) return NextResponse.json({ error: 'Link at least one hook template first.' }, { status: 400 });
    const found = await db.hook.findMany({ where: { id: { in: linkedHookIds } } });
    const hooks = linkedHookIds.map((id) => found.find((h: any) => h.id === id)).filter(Boolean);
    const context = { title: piece.title, angle: piece.angle || piece.idea?.angle, who: piece.who || piece.idea?.who, pain: piece.pain || piece.idea?.pain, notes: piece.notesText, pillar_thesis: piece.pillar?.enrichment?.thesis };
    const system = fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8') + '\n\n=====\n\n' + fs.readFileSync(path.join(process.cwd(), 'prompts/agents/hook-filler.md'), 'utf8');
    const candidates: any[] = await Promise.all(hooks.map(async (hook: any) => {
      if (!hook.isTemplate) return { hookId: hook.id, template: hook.text, text: hook.text, pattern: hook.type || 'direct', isTemplate: false, note: '' };
      const fill = async (reason = '') => { const out = await runClaude({ model: 'sonnet', agentName: 'hook-filler', trigger: 'hooks-fill', inputRef: { pieceId: piece.id, hookId: hook.id, retry: Boolean(reason) }, prompt: `TEMPLATE: ${hook.text}\nPIECE:\n${JSON.stringify(context)}${reason}`, system, jsonSchema: schema, temperature: .6, maxTokens: 1200 }); return parseJson(out.text); };
      let filled = await fill(); let check = lintScript({ script: filled.hook || '', wordRange: [1, 99], format: 'hook' });
      if (check.errors.length) filled = await fill(`\nPREVIOUS ATTEMPT REJECTED: ${check.errors.map((e: any) => e.message).join(' ')}`);
      return { hookId: hook.id, template: hook.text, text: cleanDashes(String(filled.hook || hook.text).trim()), pattern: String(filled.pattern || 'direct'), isTemplate: true, fits: filled.fits !== false, note: filled.note || '' };
    }));
    const updated = await db.piece.update({ where: { id: piece.id }, data: { hookCandidatesJson: candidates, hookId: candidates[0]?.hookId || null, hookText: candidates[0]?.text || null } });
    return NextResponse.json({ candidates, activeHook: updated.hookText });
  } catch (error) { return NextResponse.json({ error: String(error) }, { status: 500 }); }
}
