import { getPrisma } from './prisma';

export async function recall(scope: string, limit = 20) {
  const entries = await getPrisma().agentMemory.findMany({ where: { scope }, orderBy: { createdAt: 'desc' }, take: limit });
  return entries.map((entry) => `- ${entry.key}: ${entry.value}`).join('\n');
}

export async function remember(scope: string, key: string, value: string) {
  return getPrisma().agentMemory.upsert({ where: { scope_key: { scope, key } }, create: { scope, key, value }, update: { value } });
}
