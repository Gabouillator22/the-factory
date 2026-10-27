import fs from 'fs';
import path from 'path';

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, 'prompts', file), 'utf8');
const readVoice = (file: string) => fs.readFileSync(path.join(root, 'voice', file), 'utf8');
const formatFor = (agentName: string) => {
  if (agentName === 'instagram-carousel-writer' || agentName === 'carousel-writer' || agentName === 'carousel-slide-writer') return 'formats/carousel.md';
  if (agentName === 'linkedin-post-writer') return 'formats/linkedin-post.md';
  if (agentName === 'x-post-writer') return 'formats/x-post.md';
  if (agentName === 'x-thread-writer') return 'formats/x-thread.md';
  if (agentName === 'youtube-long-form-writer') return 'formats/youtube-long.md';
  return 'formats/reel.md';
};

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

export function buildWriterSystemPrompt(agentName: string, frameworkId?: string, additiveOverride?: string) {
  const samples = voiceSamples(frameworkId);
  const layers = [read('core/brand.md'), read('core/voice.md'), read('core/honesty.md'), read('core/ai-tells.md'), readVoice('avoid-ai-writing.md'), read(formatFor(agentName)), '# VOICE_SAMPLES\n' + samples.map((sample) => `## ${sample.id}\n${sample.script}`).join('\n\n')];
  if (additiveOverride?.trim()) layers.push(`# EXTRA INSTRUCTIONS FROM GABRIEL\n${additiveOverride.trim()}`);
  return layers.join('\n\n=====\n\n');
}

export function getVoiceSamples(frameworkId?: string) { return voiceSamples(frameworkId); }
