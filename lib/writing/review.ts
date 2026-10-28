import fs from 'fs';
import path from 'path';
import { runClaude } from '../anthropic';

const readPrompt = (file: string) => fs.readFileSync(path.join(process.cwd(), 'prompts', file), 'utf8');
const readVoiceDoc = (file: string) => { try { return fs.readFileSync(path.join(process.cwd(), 'voice', file), 'utf8'); } catch { return ''; } };
const parse = (text: string): any => { const clean = String(text || '').replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };

const schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    approved: { type: 'boolean' },
    violations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          rule: { type: 'string' },
          severity: { type: 'string' },
          quote: { type: 'string' },
          why: { type: 'string' },
          fix_direction: { type: 'string' },
        },
        required: ['rule', 'severity', 'quote', 'why', 'fix_direction'],
      },
    },
    read_aloud_note: { type: 'string' },
    core_idea_covered: { type: 'boolean' },
  },
  required: ['approved', 'violations', 'read_aloud_note', 'core_idea_covered'],
};

export type ReviewViolation = { rule: string; severity: 'blocking' | 'minor' | string; quote: string; why: string; fix_direction: string };
export type ReviewResult = { approved: boolean; violations: ReviewViolation[]; readAloudNote: string; coreIdeaCovered: boolean; runId: string };

// The second agent Gabriel asked for: reads the finished script cold, once, against the full rule
// set, and reports violations with exact quotes for a separate rewrite pass. This is a real second
// opinion (semantic judgment: did Definition->Mechanism->Instance actually happen, was RESOLUTION
// delivered, does a sentence sound like something no one would say) — not a rerun of the
// deterministic lint, which only catches pattern-matchable things.
export async function reviewScript(input: {
  script: string; hooks: string[]; angle: string; who: string; pain: string; why: string; resolution: string; coreIdea?: unknown; framework: string; deterministicFlags: string[];
}): Promise<ReviewResult> {
  const brand = readPrompt('core/brand.md');
  const reviewerPrompt = readPrompt('agents/script-reviewer.md');
  const system = [brand, readVoiceDoc('OPINION_DNA.md'), readVoiceDoc('VOICE_DNA.md'), reviewerPrompt].filter(Boolean).join('\n\n=====\n\n');
  const prompt = `SCRIPT:\n${input.script}\n\nHOOKS:\n${input.hooks.map((h, i) => `${i + 1}. ${h}`).join('\n')}\n\nANGLE: ${input.angle}\nWHO: ${input.who}\nPAIN: ${input.pain}\nWHY: ${input.why}\nRESOLUTION: ${input.resolution}\n\nCORE IDEA (if present, every beat must be covered and its resolution must land):\n${input.coreIdea ? JSON.stringify(input.coreIdea) : '(none)'}\n\nFRAMEWORK:\n${input.framework}\n\nDETERMINISTIC_FLAGS (already caught by code lint, don't re-report):\n${input.deterministicFlags.join(', ') || '(none)'}`;
  const out = await runClaude({ model: 'sonnet', agentName: 'script-reviewer', trigger: 'writing-pipeline:review', inputRef: {}, system, prompt, jsonSchema: schema, temperature: 0.3, maxTokens: 2000 });
  const r = parse(out.text);
  const violations: ReviewViolation[] = Array.isArray(r.violations) ? r.violations : [];
  const coreIdeaCovered = input.coreIdea ? r.core_idea_covered === true : true;
  if (input.coreIdea && !coreIdeaCovered) violations.push({ rule: 'core_idea_covered', severity: 'blocking', quote: '', why: 'The script does not cover every supplied core-idea beat or land its resolution.', fix_direction: 'Cover each core-idea beat in framework order and make the supplied resolution explicit.' });
  return { approved: Boolean(r.approved) && coreIdeaCovered && !violations.some((v) => v.severity === 'blocking'), violations, readAloudNote: String(r.read_aloud_note || ''), coreIdeaCovered, runId: out.runId };
}
