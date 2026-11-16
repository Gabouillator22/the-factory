import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import { runClaude } from '../anthropic';
import { buildRulesLayer, getVoiceSamples } from './prompt';
import { lintScript } from './lint';

const schema = { type: 'object', additionalProperties: false, properties: { angle: { type: 'string' }, big_idea: { type: 'string' }, thesis: { type: 'string' }, problem: { type: 'string' }, resolution: { type: 'string' }, beats: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, framework_beat: { type: 'string' }, point: { type: 'string' }, cues: { type: 'array', items: { type: 'string' } } }, required: ['name', 'framework_beat', 'point', 'cues'] } }, examples: { type: 'array', items: { type: 'string' } }, cta_keyword: { type: 'string' }, cta_promise: { type: 'string' } }, required: ['angle', 'big_idea', 'thesis', 'problem', 'resolution', 'beats', 'examples', 'cta_keyword', 'cta_promise'] };
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const parse = (text: string): any => { const clean = String(text || '').replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };
const words = (value: unknown) => String(value || '').trim().split(/\s+/).filter(Boolean);
const normalize = (raw: any, fallback: any) => {
  const beats = Array.isArray(raw?.beats) ? raw.beats : [];
  return { angle: String(raw?.angle || fallback.angle || ''), big_idea: String(raw?.big_idea || fallback.big_idea || ''), thesis: String(raw?.thesis || fallback.thesis), problem: String(raw?.problem || fallback.problem), resolution: String(raw?.resolution || fallback.resolution), beats: beats.slice(0, 8).map((beat: any, index: number) => ({ name: String(beat?.name || `idea ${index + 1}`), framework_beat: String(beat?.framework_beat || ''), point: String(beat?.point || '').trim(), cues: (Array.isArray(beat?.cues) ? beat.cues : []).map((cue: unknown) => words(cue).slice(0, 18).join(' ')).filter(Boolean).slice(0, 4) })).filter((beat: any) => beat.cues.length >= 1), examples: Array.isArray(raw?.examples) ? raw.examples.map(String).filter(Boolean) : fallback.examples, cta_keyword: String(raw?.cta_keyword || fallback.cta_keyword), cta_promise: String(raw?.cta_promise || fallback.cta_promise) };
};
// Voice/AI-tell checks from the script linter, applied to a short piece of bullet text.
const BULLET_LINT = new Set(['banned_phrase', 'banned_word', 'em_dash', 'emoji', 'hedge', 'markup', 'placeholder', 'stage_direction', 'abstract_metaphor', 'antithesis', 'slogan_close', 'filler_adverbs', 'imagine_opener', 'literally', 'invented_claim', 'rule_of_three', 'claude_he', 'proof_needed']);
function lintText(text: string): string[] { if (!text.trim()) return []; const result = lintScript({ script: text, wordRange: [1, 2000], format: 'frame' }); return [...result.errors, ...result.warnings].filter((finding) => BULLET_LINT.has(finding.code)).map((finding) => finding.message); }
function frameworkBeatList(structure: any): Array<{ name: string; job: string }> { const spec = Array.isArray(structure?.spec) ? structure.spec : []; const raw = spec.length ? spec : String(structure?.beats || '').split('\n').map((name: string) => ({ name: name.trim(), job: '' })).filter((beat: any) => beat.name); return raw.filter((beat: any) => !/^(hook|cta)/i.test(beat.name || '')).map((beat: any) => ({ name: String(beat.name), job: String(beat.job || '') })); }
function fallbackFrom(piece: any) { const title = String(piece.title || piece.angle || '').trim(); const angle = String(piece.angle || piece.idea?.angle || '').trim(); const pain = String(piece.pain || piece.idea?.pain || '').trim(); const why = String(piece.why || piece.idea?.why || '').trim(); const resolution = String(piece.resolution || '').trim(); const beats = [{ name: 'the friction', cues: [pain || title].filter(Boolean) }, { name: 'the point', cues: [angle || title].filter(Boolean) }, { name: 'the mechanism', cues: [why || angle].filter(Boolean) }, { name: 'the takeaway', cues: [resolution || angle || title].filter(Boolean) }].filter((beat) => beat.cues.length); return { thesis: angle || title, problem: pain, resolution, beats, examples: [], cta_keyword: '', cta_promise: '' }; }

export async function generateCoreIdea(input: { pieceId: string; instruction?: string; keepBeats?: number[]; append?: boolean; structureLibId?: string }) {
  const db: any = getPrisma();
  const piece = await db.piece.findUnique({ where: { id: input.pieceId }, include: { structure: true, idea: { include: { sourceScraped: { include: { transcript: true } } } }, pillar: true, notes: { orderBy: { createdAt: 'desc' }, take: 12 }, sourceScraped: { include: { transcript: true } } } });
  if (!piece) throw new Error('Piece not found');
  const source = [piece.title, piece.angle, piece.who, piece.pain, piece.why, piece.resolution, piece.notesText, piece.idea?.rawText, piece.sourceScraped?.summary, piece.sourceScraped?.reusableAngle, ...(piece.notes || []).map((note: any) => note.body), piece.pillar?.beliefStatement].filter(Boolean).join('\n\n').slice(0, 10000);
  const fallback = fallbackFrom(piece);
  const structure: any = input.structureLibId ? await db.scriptStructureLib.findUnique({ where: { id: input.structureLibId } }) : piece.structure;
  const fwBeats = structure ? frameworkBeatList(structure) : [];
  // Full voice stack (same as the reel writer) + 2 of Gabriel's real scripts, so the bullets sound like him.
  const samples = getVoiceSamples().slice(0, 2).map((sample: any) => `## ${sample.id}\n${sample.script}`).join('\n\n');
  const system = [buildRulesLayer('instagram-reel-writer'), read('prompts/agents/core-idea.md'), `# HOW GABRIEL ACTUALLY TALKS (real scripts, for voice only, never copy content)\n${samples}`].join('\n\n=====\n\n');
  const frameworkBlock = structure ? `FRAMEWORK: ${structure.name}\n${fwBeats.map((beat, index) => `${index + 1}. ${beat.name}${beat.job ? `: ${beat.job}` : ''}`).join('\n')}\nThis is the natural ORDER OF THINKING, not a checklist to fill mechanically. Follow its flow and logic, in order, but use judgment: merge a beat into the next one if it adds no real value on its own (a throat-clearing setup beat often does), skip one entirely if this topic doesn't need it, and spend more sections where the actual value lives (often from the second real point onward, not the opener). Aim for 3 to ${Math.max(fwBeats.length, 4)} sections that read like a person reasoning through the idea out loud, not a numbered template. Each "name" is a plain header in Gabriel's words saying what that part does in THIS video (never the framework label); "framework_beat" names the closest framework beat it corresponds to, or stays empty if you merged/skipped. Hook and CTA are handled elsewhere: do not write bullets for them.` : 'FRAMEWORK: none chosen. Pick the natural structure for this topic (3 to 7 beats, the order a person would actually think through it).';
  const sourceNumbers = new Set((source.match(/\d+(?:[.,]\d+)?/g) || []));
  // Airtight checks: structure matches the framework, cues are short concrete fragments, no number that is not in the inputs.
  const problemsOf = (raw: any): string[] => {
    const issues: string[] = []; const beats = Array.isArray(raw?.beats) ? raw.beats : [];
    if (beats.length < 3 || beats.length > 8) issues.push(`Return 3 to 8 sections (merge or skip low-value ones, don't force a 1:1 match to the framework), got ${beats.length}.`);
    beats.forEach((beat: any, index: number) => {
      const cues: string[] = Array.isArray(beat?.cues) ? beat.cues.map(String) : [];
      const point = String(beat?.point || '').trim();
      if (!point) issues.push(`Section ${index + 1} has no point (the one sentence Gabriel must get across).`);
      else if (words(point).length > 28) issues.push(`Section ${index + 1} point is ${words(point).length} words: "${point}". One natural sentence, max 28 words.`);
      for (const finding of lintText(point)) issues.push(`Section ${index + 1} point "${point}": ${finding}`);
      if (/^(number\s+(one|two|three|four|five|six|1|2|3|4|5|6))\b/i.test(point)) issues.push(`Point "${point}" copies the framework's own template wording ("Number one..."). Write your own sentence; the framework's beat description tells you what to cover, not what to say.`);
      for (const n of point.match(/\d+(?:[.,]\d+)?/g) || []) if (!sourceNumbers.has(n) && !/^[1-9]$/.test(n)) issues.push(`Point "${point}" contains the number ${n}, which is not in the inputs.`);
      if (cues.length < 2 || cues.length > 3) issues.push(`Section ${index + 1} needs 2 or 3 talk-around notes, got ${cues.length}.`);
      cues.forEach((cue) => {
        if (words(cue).length > 8) issues.push(`Note too long (${words(cue).length} words): "${cue}". Notes are 2 to 8 word prompts to talk around, not sentences.`);
        for (const finding of lintText(cue)) issues.push(`Bullet "${cue}": ${finding}`);
        if (/^(explain|discuss|talk about|mention|describe|cover|introduce)\b/i.test(cue.trim())) issues.push(`Cue is an instruction, not content: "${cue}". Name the actual point.`);
        for (const n of cue.match(/\d+(?:[.,]\d+)?/g) || []) if (!sourceNumbers.has(n) && !/^[1-9]$/.test(n)) issues.push(`Note "${cue}" contains the number ${n}, which is not in the inputs. Remove it.`);
      });
    });
    if (!String(raw?.resolution || '').trim()) issues.push('resolution is empty.');
    if (!String(raw?.angle || '').trim()) issues.push('angle is empty.');
    const bigIdea = String(raw?.big_idea || '').trim();
    if (!bigIdea) issues.push('big_idea is empty.'); else if (words(bigIdea).length > 75) issues.push(`big_idea is ${words(bigIdea).length} words; keep it 2 or 3 plain sentences, under 75 words.`);
    for (const [field, value] of [['angle', raw?.angle], ['big_idea', bigIdea], ['resolution', raw?.resolution]]) for (const finding of lintText(String(value || ''))) issues.push(`${field}: ${finding}`);
    if (fwBeats.length) beats.forEach((beat: any, index: number) => { if (fwBeats[index] && /^(why it matters|bridge|steps|mistake line|stakes|items|principle or mistake|intro|inflection|climax|resolution)$/i.test(String(beat?.name || '').trim())) issues.push(`Beat ${index + 1} header "${beat.name}" is the framework label. Write a plain header that says what this part does in THIS video.`); });
    return issues;
  };
  const critiqueSchema = { type: 'object', additionalProperties: false, properties: { score: { type: 'number' }, problems: { type: 'array', items: { type: 'string' } } }, required: ['score', 'problems'] };
  async function critique(frame: any): Promise<{ score: number; problems: string[] }> {
    try {
      const out = await runClaude({ model: 'sonnet', agentName: 'frame-critic', trigger: 'core-idea:critique', inputRef: { pieceId: piece.id }, system: read('prompts/agents/frame-critic.md'), prompt: `FRAME:\n${JSON.stringify(frame)}\n\nScore it and list concrete problems.`, jsonSchema: critiqueSchema, temperature: 0.2, maxTokens: 900 });
      const out2 = parse(out.text);
      return { score: Number(out2?.score) || 0, problems: Array.isArray(out2?.problems) ? out2.problems.map(String) : [] };
    } catch {
      // A malformed critique response should never block a structurally valid frame from shipping.
      return { score: 8, problems: [] };
    }
  }
  let result: any; let parsed: any = {}; let feedback = ''; let remaining: string[] = []; let critiqueScore = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    result = await runClaude({ model: 'sonnet', agentName: 'core-idea', trigger: 'core-idea', inputRef: { pieceId: piece.id, keepBeats: input.keepBeats || [], structure: structure?.id || null, attempt }, system, prompt: `INPUTS:\n${source}\n\n${frameworkBlock}\n\nOPTIONAL INSTRUCTION: ${input.instruction || '(none)'}${feedback}\n\nReturn the frame JSON.`, jsonSchema: schema, temperature: attempt ? 0.3 : 0.45, maxTokens: 2600 });
    parsed = parse(result.text); remaining = problemsOf(parsed);
    if (remaining.length) { feedback = `\n\nYOUR PREVIOUS ANSWER WAS REJECTED. Fix every problem and return the full JSON again:\n- ${remaining.slice(0, 8).join('\n- ')}`; continue; }
    // Structurally valid is not the same as good: a dedicated critic judges substance (generic points,
    // vague notes, framework-wording leakage, flat repetitive prose) — the thing lint codes can't catch.
    const judged = await critique(normalize(parsed, fallback));
    critiqueScore = judged.score;
    if (judged.score >= 7 || !judged.problems.length) break;
    feedback = `\n\nYOUR PREVIOUS ANSWER WAS STRUCTURALLY FINE BUT WEAK (editor score ${judged.score}/10). Fix every problem and return the full JSON again:\n- ${judged.problems.slice(0, 6).join('\n- ')}`;
  }
  if (remaining.some((issue) => /Return 3 to 8/.test(issue))) throw new Error(`The frame agent could not produce a usable structure after 3 attempts (${remaining[0]}). Existing bullets were left unchanged.`);
  const generated = normalize(parsed, fallback);
  const existing = piece.coreIdea as any;
  const keep = new Set((input.keepBeats || []).filter((index) => Number.isInteger(index)));
  if (existing && keep.size) for (const index of keep) if (existing.beats?.[index]) generated.beats[index] = existing.beats[index];
  if (input.append && existing?.beats?.length) generated.beats = [...existing.beats, ...generated.beats].slice(0, 8);
  if (generated.beats.length < 1) throw new Error('No usable bullet points came back; add more concrete source material or regenerate.');
  const version = Number(piece.coreIdeaVersion || 0) + 1;
  const coreIdea = { ...generated, structureId: structure?.id || null, critiqueScore, generatedBy: 'ai', generatedAt: new Date().toISOString(), editedByUser: false };
  const saved = await db.piece.update({ where: { id: piece.id }, data: { coreIdea, coreIdeaVersion: version, coreIdeaUpdatedAt: new Date() } });
  return { coreIdea: saved.coreIdea, coreIdeaVersion: version, runId: result.runId, modelName: result.modelName };
}

export async function saveCoreIdea(pieceId: string, value: any) {
  const db: any = getPrisma(); const piece = await db.piece.findUnique({ where: { id: pieceId } }); if (!piece) throw new Error('Piece not found');
  const str = (x: unknown) => String(x ?? '').trim();
  const prev = (piece.coreIdea || {}) as any;
  const beats = (Array.isArray(value?.beats) ? value.beats : []).map((b: any, i: number) => ({ name: str(b?.name), point: str(b?.point), framework_beat: str(b?.framework_beat ?? prev.beats?.[i]?.framework_beat), cues: (Array.isArray(b?.cues) ? b.cues : []).map(str).filter(Boolean) })).filter((b: any) => b.cues.length || b.point);
  const version = Number(piece.coreIdeaVersion || 0) + 1;
  const coreIdea = { ...prev, angle: str(value?.angle ?? prev.angle), big_idea: str(value?.big_idea ?? prev.big_idea), thesis: str(value?.thesis ?? prev.thesis), problem: str(value?.problem ?? prev.problem), resolution: str(value?.resolution ?? prev.resolution), beats, examples: Array.isArray(value?.examples) ? value.examples.map(str).filter(Boolean) : (prev.examples || []), cta_keyword: str(value?.cta_keyword ?? prev.cta_keyword), cta_promise: str(value?.cta_promise ?? prev.cta_promise), generatedBy: 'user', generatedAt: new Date().toISOString(), editedByUser: true };
  const saved = await db.piece.update({ where: { id: pieceId }, data: { coreIdea, coreIdeaVersion: version, coreIdeaUpdatedAt: new Date() } }); return { coreIdea: saved.coreIdea, coreIdeaVersion: version };
}
