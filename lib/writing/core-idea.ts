import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import { runClaude } from '../anthropic';

const schema = { type: 'object', additionalProperties: false, properties: { thesis: { type: 'string' }, problem: { type: 'string' }, resolution: { type: 'string' }, beats: { type: 'array', minItems: 4, maxItems: 8, items: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, cues: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string' } } }, required: ['name', 'cues'] } }, examples: { type: 'array', items: { type: 'string' } }, cta_keyword: { type: 'string' }, cta_promise: { type: 'string' } }, required: ['thesis', 'problem', 'resolution', 'beats', 'examples', 'cta_keyword', 'cta_promise'] };
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const parse = (text: string): any => { const clean = String(text || '').replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };
const words = (value: unknown) => String(value || '').trim().split(/\s+/).filter(Boolean);
const normalize = (raw: any, fallback: any) => {
  const beats = Array.isArray(raw?.beats) ? raw.beats : [];
  return { thesis: String(raw?.thesis || fallback.thesis), problem: String(raw?.problem || fallback.problem), resolution: String(raw?.resolution || fallback.resolution), beats: beats.slice(0, 8).map((beat: any, index: number) => ({ name: String(beat?.name || `idea ${index + 1}`), cues: (Array.isArray(beat?.cues) ? beat.cues : []).map((cue: unknown) => words(cue).slice(0, 9).join(' ')).filter(Boolean).slice(0, 4) })).filter((beat: any) => beat.cues.length >= 1), examples: Array.isArray(raw?.examples) ? raw.examples.map(String).filter(Boolean) : fallback.examples, cta_keyword: String(raw?.cta_keyword || fallback.cta_keyword), cta_promise: String(raw?.cta_promise || fallback.cta_promise) };
};
function fallbackFrom(piece: any) { const title = String(piece.title || piece.angle || '').trim(); const angle = String(piece.angle || piece.idea?.angle || '').trim(); const pain = String(piece.pain || piece.idea?.pain || '').trim(); const why = String(piece.why || piece.idea?.why || '').trim(); const resolution = String(piece.resolution || '').trim(); const beats = [{ name: 'the friction', cues: [pain || title].filter(Boolean) }, { name: 'the point', cues: [angle || title].filter(Boolean) }, { name: 'the mechanism', cues: [why || angle].filter(Boolean) }, { name: 'the takeaway', cues: [resolution || angle || title].filter(Boolean) }].filter((beat) => beat.cues.length); return { thesis: angle || title, problem: pain, resolution, beats, examples: [], cta_keyword: '', cta_promise: '' }; }

export async function generateCoreIdea(input: { pieceId: string; instruction?: string; keepBeats?: number[]; append?: boolean }) {
  const db: any = getPrisma();
  const piece = await db.piece.findUnique({ where: { id: input.pieceId }, include: { idea: { include: { sourceScraped: { include: { transcript: true } } } }, pillar: true, notes: { orderBy: { createdAt: 'desc' }, take: 12 }, sourceScraped: { include: { transcript: true } } } });
  if (!piece) throw new Error('Piece not found');
  const source = [piece.title, piece.angle, piece.who, piece.pain, piece.why, piece.resolution, piece.notesText, piece.idea?.rawText, piece.sourceScraped?.summary, piece.sourceScraped?.reusableAngle, ...(piece.notes || []).map((note: any) => note.body), piece.pillar?.beliefStatement].filter(Boolean).join('\n\n').slice(0, 10000);
  const fallback = fallbackFrom(piece);
  const system = [read('prompts/core/brand.md'), read('prompts/core/honesty.md'), read('voice/OPINION_DNA.md'), read('prompts/agents/core-idea.md')].join('\n\n=====\n\n');
  const result = await runClaude({ model: 'sonnet', agentName: 'core-idea', trigger: 'core-idea', inputRef: { pieceId: piece.id, keepBeats: input.keepBeats || [] }, system, prompt: `INPUTS:\n${source}\n\nOPTIONAL INSTRUCTION: ${input.instruction || '(none)'}\n\nReturn the core idea JSON.`, jsonSchema: schema, temperature: 0.45, maxTokens: 2200 });
  const generated = normalize(parse(result.text), fallback);
  const existing = piece.coreIdea as any;
  const keep = new Set((input.keepBeats || []).filter((index) => Number.isInteger(index)));
  if (existing && keep.size) for (const index of keep) if (existing.beats?.[index]) generated.beats[index] = existing.beats[index];
  if (input.append && existing?.beats?.length) generated.beats = [...existing.beats, ...generated.beats].slice(0, 8);
  if (generated.beats.length < 4) throw new Error('Core idea needs 4 to 8 usable beats; add more concrete source material or regenerate with an instruction.');
  const version = Number(piece.coreIdeaVersion || 0) + 1;
  const coreIdea = { ...generated, generatedBy: 'ai', generatedAt: new Date().toISOString(), editedByUser: false };
  const saved = await db.piece.update({ where: { id: piece.id }, data: { coreIdea, coreIdeaVersion: version, coreIdeaUpdatedAt: new Date() } });
  return { coreIdea: saved.coreIdea, coreIdeaVersion: version, runId: result.runId, modelName: result.modelName };
}

export async function saveCoreIdea(pieceId: string, value: any) {
  const db: any = getPrisma(); const piece = await db.piece.findUnique({ where: { id: pieceId } }); if (!piece) throw new Error('Piece not found');
  const normalized = normalize(value, fallbackFrom(piece)); if (normalized.beats.length < 1) throw new Error('Core idea needs at least one beat.');
  const version = Number(piece.coreIdeaVersion || 0) + 1; const coreIdea = { ...normalized, generatedBy: 'user', generatedAt: new Date().toISOString(), editedByUser: true };
  const saved = await db.piece.update({ where: { id: pieceId }, data: { coreIdea, coreIdeaVersion: version, coreIdeaUpdatedAt: new Date() } }); return { coreIdea: saved.coreIdea, coreIdeaVersion: version };
}
