import fs from 'fs';
import path from 'path';

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, 'prompts', file), 'utf8');
const readVoice = (file: string) => { try { return fs.readFileSync(path.join(root, 'voice', file), 'utf8'); } catch { return ''; } };
const formatFor = (agentName: string) => {
  if (agentName === 'instagram-carousel-writer' || agentName === 'carousel-writer' || agentName === 'carousel-slide-writer') return 'formats/carousel.md';
  if (agentName === 'linkedin-post-writer') return 'formats/linkedin-post.md';
  if (agentName === 'x-post-writer') return 'formats/x-post.md';
  if (agentName === 'x-thread-writer') return 'formats/x-thread.md';
  if (agentName === 'youtube-long-form-writer') return 'formats/youtube-long.md';
  return 'formats/reel.md';
};
const isTalkingHead = (agentName: string) => agentName === 'instagram-reel-writer' || agentName === 'tiktok-short-writer';

type VoiceSample = { id: string; framework?: string; script: string };
function voiceSamples(frameworkId?: string) {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'db/writing/voice-samples.json'), 'utf8')) as { samples: VoiceSample[] };
  const defaults = frameworkId === 'ss_gl_problem_fix_rehook'
    ? ['tools-in-sync', 'sop-to-agent', 'delegate-models']
    : ['sop-to-agent', 'delegate-models', 'map-process'];
  const matching = frameworkId ? data.samples.filter((sample) => sample.framework === frameworkId) : [];
  const selected = [...matching, ...defaults.map((id) => data.samples.find((sample) => sample.id === id)).filter(Boolean) as VoiceSample[]];
  return selected.filter((sample, index, all) => all.findIndex((item) => item.id === sample.id) === index).slice(0, 3);
}

// Compact, generation-time version of the blacklist: lint.ts catches violations AFTER the fact and
// sends them to the editor rewrite loop, which costs a pass. Telling every agent up front cuts that
// loop down for the words/phrases we already know are banned.
let blacklistBlock = '';
function getBlacklistBlock() {
  if (blacklistBlock) return blacklistBlock;
  try {
    const data = JSON.parse(readVoice('blacklist.json') || '{}') as { words?: string[]; phrases?: string[] };
    const items = [...(data.words || []), ...(data.phrases || [])];
    blacklistBlock = items.length ? `# BLACKLIST (never use any of these, exact words or close variants)\n${items.join(', ')}` : '';
  } catch { blacklistBlock = ''; }
  return blacklistBlock;
}

// The full rule stack every agent that touches final wording must see — writer, editor, carousel,
// everything except the hook agent (which has its own equivalent in lib/writing/hooks.ts, scoped
// to one-line hooks) and the reviewer (which has its own narrower judgment-only stack in review.ts).
// Centralized so a rule added here reaches every writing surface, not just whichever one someone
// remembered to update.
export function buildRulesLayer(agentName: string) {
  return [
    read('core/brand.md'),
    read('core/voice.md'),
    read('core/honesty.md'),
    read('core/ai-tells.md'),
    readVoice('avoid-ai-writing.md'),
    getBlacklistBlock(),
    readVoice('OPINION_DNA.md'),
    readVoice('VOICE_DNA.md'),
    // Mariah's file gives structure (the beat skeleton); spoken-rhythm.md gives sentence mechanics
    // and explicitly scopes down VOICE_DNA's carousel-measured short-sentence rule for these two
    // talking-head formats, where core/voice.md's reel-measured rhythm governs instead.
    ...(isTalkingHead(agentName) ? [readVoice('MARIAH_BRUNNER_VOICE_PATTERNS.md'), read('formats/spoken-rhythm.md')] : []),
  ].filter(Boolean).join('\n\n=====\n\n');
}

export function buildWriterSystemPrompt(agentName: string, frameworkId?: string, additiveOverride?: string, outputMode?: 'script' | 'frame') {
  const samples = voiceSamples(frameworkId);
  const layers = [
    buildRulesLayer(agentName),
    read(outputMode === 'frame' ? 'formats/frame.md' : formatFor(agentName)),
    '# VOICE_SAMPLES\n' + samples.map((sample) => `## ${sample.id}\n${sample.script}`).join('\n\n'),
  ].filter(Boolean);
  if (additiveOverride?.trim()) layers.push(`# EXTRA INSTRUCTIONS FROM GABRIEL\n${additiveOverride.trim()}`);
  return layers.join('\n\n=====\n\n');
}

// The editor (the agent that actually rewrites text when lint or the reviewer flags something)
// needs the same rule stack the writer had, plus its own rewrite-specific instructions and 2 voice
// samples for rhythm — otherwise it rewrites blind to rules it's never seen and can reintroduce a
// violation nobody is checking for in that pass.
export function buildEditorSystemPrompt(agentName: string, frameworkId?: string) {
  const samples = voiceSamples(frameworkId).slice(0, 2);
  const layers = [buildRulesLayer(agentName), read('agents/editor.md'), '# VOICE_SAMPLES\n' + samples.map((sample) => `## ${sample.id}\n${sample.script}`).join('\n\n')].filter(Boolean);
  return layers.join('\n\n=====\n\n');
}

export function getVoiceSamples(frameworkId?: string) { return voiceSamples(frameworkId); }
