import fs from 'fs';
import path from 'path';
import { runClaude } from '../anthropic';
import { lintScript } from './lint';
import { cleanDashes } from './layers';

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    hook: { type: 'string' },
    pattern: { type: 'string' },
    score: { type: 'number' },
    fits: { type: 'boolean' },
    note: { type: 'string' },
    adapted: { type: 'boolean' },
    alternatives: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { hook: { type: 'string' }, pattern: { type: 'string' }, score: { type: 'number' } }, required: ['hook', 'pattern', 'score'] } },
  },
  required: ['hook', 'pattern', 'score', 'fits', 'note', 'adapted', 'alternatives'],
};
const parse = (text: string): any => { const clean = String(text || '').replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };
const readPrompt = (file: string) => fs.readFileSync(path.join(process.cwd(), 'prompts', file), 'utf8');

export type FilledHook = { hookId: string; text: string; isTemplate: boolean; pattern?: string; score?: number; note?: string };

// Shared by lib/writing/pipeline.ts (generate-script) and app/api/pieces/[id]/hooks/fill.
// Generates 3 scored draft variants of a template hook, self-critiqued by the model
// (specificity, would-a-human-say-this, hedging/metaphor/stacking avoidance, grammaticality),
// then deterministically re-validates the winner and retries once if it still fails.
export async function fillHookTemplate(hook: { id: string; text: string; isTemplate: boolean }, context: Record<string, unknown>, trigger: string): Promise<FilledHook & { calls: string[] }> {
  const calls: string[] = [];
  if (!hook.isTemplate) return { hookId: hook.id, text: hook.text, isTemplate: false, calls };
  const brand = readPrompt('core/brand.md'); const fillerPrompt = readPrompt('agents/hook-filler.md');
  const system = `${brand}\n\n=====\n\n${fillerPrompt}`;
  const fill = async (reason = '') => {
    const out = await runClaude({ model: 'sonnet', agentName: 'hook-filler', trigger, inputRef: { hookId: hook.id, retry: Boolean(reason) }, prompt: `TEMPLATE: ${hook.text}\nPIECE:\n${JSON.stringify(context)}${reason}`, system, jsonSchema: schema, temperature: 0.8, maxTokens: 1200 });
    calls.push(out.runId); return parse(out.text);
  };
  const pickBest = (filled: any) => {
    const candidates = [{ hook: filled.hook, pattern: filled.pattern, score: Number(filled.score) || 0 }, ...(filled.alternatives || []).map((a: any) => ({ hook: a.hook, pattern: a.pattern, score: Number(a.score) || 0 }))].filter((c) => c.hook);
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0] || { hook: filled.hook, pattern: filled.pattern, score: 0 };
  };
  let filled = await fill(); let best = pickBest(filled); let check = lintScript({ script: best.hook || '', wordRange: [1, 99], format: 'hook' });
  if (check.errors.length || !best.hook) {
    filled = await fill(`\nPREVIOUS ATTEMPT REJECTED: ${check.errors.map((e) => e.message).join(' ')}`);
    best = pickBest(filled); check = lintScript({ script: best.hook || '', wordRange: [1, 99], format: 'hook' });
  }
  const text = cleanDashes(String(best.hook || hook.text).trim());
  if (check.errors.length) throw new Error(`Hook filler returned an invalid hook for "${hook.text.slice(0, 40)}...": ${check.errors.map((e) => e.message).join(' ')}`);
  return { hookId: hook.id, text, isTemplate: true, pattern: best.pattern, score: best.score, note: filled.note, calls };
}
