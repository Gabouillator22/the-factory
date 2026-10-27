import fs from 'fs';
import path from 'path';

export const readPrompt = (file: string) => fs.readFileSync(path.join(process.cwd(), 'prompts', file), 'utf8');
export const voiceCore = () => [readPrompt('core/brand.md'), readPrompt('core/voice.md'), readPrompt('core/honesty.md'), readPrompt('core/ai-tells.md')].join('\n\n=====\n\n');
export const cleanDashes = (text: string) => text.replace(/\s*[—–]\s*/g, ', ');
export function parseJson(text: string): any {
  const clean = String(text || '').replace(/```json|```/g, '').trim();
  try { return JSON.parse(clean); } catch { const match = clean.match(/\[[\s\S]*\]|\{[\s\S]*\}/); if (!match) return {}; try { return JSON.parse(match[0]); } catch { return {}; } }
}
export const IDEA_SYSTEM = `You generate content ideas for Gabriel. Audience (always the same ICP): business owners doing 20 to 50k a month who want simple systems, time gained, speed to lead, more money and fewer headaches. Every idea must carry an outcome in their terms. Each idea is an ORIGINAL angle, never a rewrite or paraphrase of the source (a scraped post never becomes content directly). title: one flat claim or promise in Gabriel's spoken voice, 8 to 16 words, specific, no hype words, no colon subtitle, clearly different from the source title. rawText: 2 to 4 sentences with the claim, the mechanism (why it works), who it is for and their pain. No invented results, numbers or client stories. No unlock, leverage, seamless, game-changer, supercharge, "in today's", no em dashes.`;

export const ICP_SHORT = `Gabriel's ICP (always the same): business owners doing roughly 20 to 50k a month (agency owners, solo operators, small teams) on Instagram and YouTube. They want simple systems, more money, less time on the business, better ROI on what they already run, centralized data, clear processes, fewer headaches, speed to lead, time gained. Gabriel is the systems / AI / tools guy who builds and shares applicable step-by-step methods. Judge everything by whether it gives that owner a concrete, applicable outcome.`;
