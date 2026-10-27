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
// sends them to the editor rewrite loop, which costs a pass. Telling the writer up front cuts that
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

export function buildWriterSystemPrompt(agentName: string, frameworkId?: string, additiveOverride?: string) {
  const samples = voiceSamples(frameworkId);
  const layers = [
    read('core/brand.md'),
    read('core/voice.md'),
    read('core/honesty.md'),
    read('core/ai-tells.md'),
    readVoice('avoid-ai-writing.md'),
    getBlacklistBlock(),
    // OPINION_DNA and VOICE_DNA ground every writer; MARIAH's structural/rhythm patterns are added
    // only for talking-head formats (reel/TikTok) where "sounds human when spoken out loud" is the
    // actual bar — they don't apply to carousel/X/LinkedIn copy, which have their own format files.
    readVoice('OPINION_DNA.md'),
    readVoice('VOICE_DNA.md'),
    ...(isTalkingHead(agentName) ? [readVoice('MARIAH_BRUNNER_VOICE_PATTERNS.md')] : []),
    read(formatFor(agentName)),
    '# VOICE_SAMPLES\n' + samples.map((sample) => `## ${sample.id}\n${sample.script}`).join('\n\n'),
  ].filter(Boolean);
  if (additiveOverride?.trim()) layers.push(`# EXTRA INSTRUCTIONS FROM GABRIEL\n${additiveOverride.trim()}`);
  return layers.join('\n\n=====\n\n');
}

export function getVoiceSamples(frameworkId?: string) { return voiceSamples(frameworkId); }
