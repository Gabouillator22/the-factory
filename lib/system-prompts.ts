import { getPrisma } from './prisma';
import { recall } from './agent-memory';

export async function withLearnings(base: string, options: { platform?: string; pillarId?: string } = {}) {
  const setting = await getPrisma().setting.findUnique({ where: { key: 'learnings_current' } });
  const global = await recall('global');
  const platform = options.platform ? await recall(`platform:${options.platform}`) : '';
  const pillar = options.pillarId ? await recall(`pillar:${options.pillarId}`) : '';
  const learningText = setting?.value ? JSON.stringify(setting.value) : 'No performance learnings recorded yet.';
  return `${base}\n\nCurrent performance learnings:\n${learningText}\n\nDurable Gabriel / La Forge memory:\n${global || '- none'}\n\nPlatform memory:\n${platform || '- none'}\n\nPillar memory:\n${pillar || '- none'}`;
}
