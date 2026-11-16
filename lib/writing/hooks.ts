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
// Backstop, not a style preference: verified live that the model can see its own "never write like
// this" example in context and still regenerate it near-verbatim, self-scored 8.9/10. Prompt text
// alone isn't enough against that — this is a deterministic, code-level rejection.
const NEGATIVE_EXAMPLES = [
  'Your onboarding chaos is just an undocumented process, and one clear checklist stops the delays that make your business look messy.',
  'This is how to turn your messy client onboarding into a consistency machine that stops repeated questions and missed files.',
  "In the next 60 seconds, I'm going to show you how to see the exact step that makes your client onboarding feel messy every single time.",
  "Don't start hiring another person until you learn how to map one repeated workflow from trigger to handoff.",
];
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
function similarity(a: string, b: string) {
  const x = new Set(norm(a).split(' ').filter(Boolean)); const y = new Set(norm(b).split(' ').filter(Boolean));
  const inter = [...x].filter((t) => y.has(t)).length; return inter / Math.max(1, x.size + y.size - inter);
}
function matchesNegativeExample(hook: string) { return NEGATIVE_EXAMPLES.find((ex) => similarity(hook, ex) >= 0.6); }
const readPrompt = (file: string) => fs.readFileSync(path.join(process.cwd(), 'prompts', file), 'utf8');
const readVoiceDoc = (file: string) => { try { return fs.readFileSync(path.join(process.cwd(), 'voice', file), 'utf8'); } catch { return ''; } };
// The hook agent is deliberately isolated from the main writer's system prompt (buildWriterSystemPrompt)
// so it gets its OWN full layer stack here, not a trimmed-down version — a hook is a different, harder
// writing problem (one line has to carry the whole scroll-stop job) and deserves its own grounding.
function hookSystemPrompt() {
  const layers = [readPrompt('core/brand.md'), readVoiceDoc('VOICE_DNA.md'), readVoiceDoc('OPINION_DNA.md'), readVoiceDoc('avoid-ai-writing.md'), readVoiceDoc('MARIAH_BRUNNER_VOICE_PATTERNS.md'), readPrompt('agents/hook-filler.md')].filter(Boolean);
  return layers.join('\n\n=====\n\n');
}

export type HookOptionDraft = { text: string; pattern?: string; score?: number };
export type FilledHook = { hookId: string; text: string; isTemplate: boolean; pattern?: string; score?: number; note?: string; options?: HookOptionDraft[] };

// Shared by lib/writing/pipeline.ts (generate-script) and app/api/pieces/[id]/hooks/fill.
// Generates 3 scored draft variants of a template hook, self-critiqued by the model
// (specificity, would-a-human-say-this, hedging/metaphor/stacking avoidance, grammaticality),
// then deterministically re-validates the winner and retries once if it still fails.
// The 7 types live in hook-filler.md; rotating which 3 a given slot is nudged toward keeps parallel
// fills (slot 0/1/2 all called at once, none can see the others' output yet) from converging on the
// same type by coincidence — the parallel equivalent of the waterfall's START_ANGLE rotation.
const TYPE_ROTATIONS = [
  'reframe/contrarian, personal-stat/build-specific, mistake/before-after',
  'diagnostic callout, comparison, numbered value promise',
  'rhetorical question, mistake/before-after, reframe/contrarian',
];
export async function fillHookTemplate(hook: { id: string; text: string; isTemplate: boolean }, context: Record<string, unknown>, trigger: string, slotIndex = 0): Promise<FilledHook & { calls: string[] }> {
  const calls: string[] = [];
  if (!hook.isTemplate) return { hookId: hook.id, text: hook.text, isTemplate: false, calls };
  const system = hookSystemPrompt();
  const preferTypes = TYPE_ROTATIONS[slotIndex % TYPE_ROTATIONS.length];
  const fill = async (reason = '') => {
    const out = await runClaude({ model: 'sonnet', agentName: 'hook-filler', trigger, inputRef: { hookId: hook.id, retry: Boolean(reason) }, prompt: `TEMPLATE: ${hook.text}\nPIECE:\n${JSON.stringify(context)}\nPREFER_TYPES (lean toward these 3 of the 7 types unless they genuinely don't fit PIECE; this keeps hooks generated in parallel from converging on the same type): ${preferTypes}${reason}`, system, jsonSchema: schema, temperature: 0.8, maxTokens: 1600 });
    calls.push(out.runId); return parse(out.text);
  };
  const pickBest = (filled: any) => {
    const all = [{ hook: filled.hook, pattern: filled.pattern, score: Number(filled.score) || 0 }, ...(filled.alternatives || []).map((a: any) => ({ hook: a.hook, pattern: a.pattern, score: Number(a.score) || 0 }))].filter((c) => c.hook);
    const clean = all.filter((c) => !matchesNegativeExample(c.hook));
    const pool = clean.length ? clean : all;
    pool.sort((a, b) => b.score - a.score);
    return pool[0] || { hook: filled.hook, pattern: filled.pattern, score: 0 };
  };
  let filled = await fill(); let best = pickBest(filled); let check = lintScript({ script: best.hook || '', wordRange: [1, 99], format: 'hook', inputText: JSON.stringify(context) + ' ' + hook.text });
  let negativeMatch = best.hook ? matchesNegativeExample(best.hook) : undefined;
  if (check.errors.length || !best.hook || negativeMatch) {
    const reason = negativeMatch ? `\nPREVIOUS ATTEMPT REJECTED: too close to a known-bad example ("${negativeMatch}"). That exact shape is banned — use a different one of the 7 types, or inject a sharp specific from PIECE.` : `\nPREVIOUS ATTEMPT REJECTED: ${check.errors.map((e) => e.message).join(' ')}`;
    filled = await fill(reason);
    best = pickBest(filled); check = lintScript({ script: best.hook || '', wordRange: [1, 99], format: 'hook', inputText: JSON.stringify(context) + ' ' + hook.text });
    negativeMatch = best.hook ? matchesNegativeExample(best.hook) : undefined;
  }
  // A correct refusal (the model found a blank it can't fill from PIECE without inventing, per
  // hook-filler.md rule 7) returns an empty hook with fits=false. Falling back to hook.text here
  // would silently ship the raw bracketed template ("(insert item)") as if it were a real hook —
  // surface the refusal instead so the caller can pick a different template rather than shoot garbage.
  if (!best.hook && filled.fits === false) {
    throw new Error(`Hook filler could not fill "${hook.text.slice(0, 60)}..." from this piece without inventing: ${filled.note || 'no reason given'}`);
  }
  const text = cleanDashes(String(best.hook || hook.text).trim());
  if (check.errors.length) throw new Error(`Hook filler returned an invalid hook for "${hook.text.slice(0, 40)}...": ${check.errors.map((e) => e.message).join(' ')}`);
  // Gabriel's call: AI alone isn't reliably good at picking the single best hook, so every slot
  // surfaces its 3 drafts (the kept pool, lint-clean, negative-example-clean when possible) and he
  // picks by hand instead of trusting the auto-selected "best" one. `text` stays the default pick.
  const allDrafts = [{ hook: filled.hook, pattern: filled.pattern, score: Number(filled.score) || 0 }, ...(filled.alternatives || []).map((a: any) => ({ hook: a.hook, pattern: a.pattern, score: Number(a.score) || 0 }))].filter((c) => c.hook);
  const optionPool = allDrafts.filter((candidate) => !matchesNegativeExample(candidate.hook) && !lintScript({ script: candidate.hook, wordRange: [1, 99], format: 'hook', inputText: JSON.stringify(context) + ' ' + hook.text }).errors.length);
  const options: HookOptionDraft[] = (optionPool.length ? optionPool : [best]).map((candidate) => ({ text: cleanDashes(candidate.hook.trim()), pattern: candidate.pattern, score: candidate.score }));
  return { hookId: hook.id, text, isTemplate: true, pattern: best.pattern, score: best.score, note: filled.note, options, calls };
}
