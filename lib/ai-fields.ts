import { getPrisma } from './prisma';
import { callLlm } from './llm/call';

function value(entity: any, key: string) {
  const map: Record<string, any> = { creator: entity.competitor?.name, script: entity.scripts?.[0]?.body, platform: Array.isArray(entity.platform) ? entity.platform.join(', ') : entity.platform, hook_candidates: Array.isArray(entity.hookCandidates) ? entity.hookCandidates.join(' | ') : entity.hookCandidates, source_label: entity.sourceLabel, core_belief: entity.coreBelief, raw_text: entity.rawText, hook_text: entity.hookText, cta_text: entity.cta?.text };
  return map[key] ?? entity[key] ?? '(none)';
}

export function renderPrompt(template: string, entity: any) {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => String(value(entity, key.trim()) || '(none)'));
}

async function loadEntity(entity: string, id: string) {
  const db: any = getPrisma();
  if (entity === 'idea') return db.idea.findUnique({ where: { id }, include: { sourceCompetitor: true, sourceScraped: { include: { competitor: true } }, scripts: { orderBy: { version: 'desc' }, take: 1 } } });
  if (entity === 'piece') return db.piece.findUnique({ where: { id }, include: { cta: true, pillar: true, idea: true, scripts: { orderBy: { version: 'desc' }, take: 1 } } });
  if (entity === 'scraped_post') return db.scrapedPost.findUnique({ where: { id }, include: { competitor: true } });
  if (entity === 'competitor') return db.competitor.findUnique({ where: { id }, include: { scraped: { orderBy: { views: 'desc' }, take: 10 } } });
  return db.hook.findUnique({ where: { id } });
}

function parseOutput(text: string, outputType: string) {
  const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
  if (outputType === 'json') return parsed.value ?? parsed;
  if (outputType === 'number') return Number(parsed.value ?? parsed.score ?? 0);
  if (outputType === 'tags') return Array.isArray(parsed.value) ? parsed.value : [String(parsed.value || '')].filter(Boolean);
  return parsed.value ?? parsed;
}

export async function runAiField(fieldId: string, entityIds: string[]) {
  const db: any = getPrisma();
  const field = await db.aiFieldDefinition.findUnique({ where: { id: fieldId } });
  if (!field) throw new Error('AI field not found');
  const results: any[] = [];
  for (const entityId of entityIds.slice(0, 25)) {
    const entity = await loadEntity(field.entity, entityId);
    if (!entity) continue;
    try {
      const out = await callLlm({ agentName: `ai-field:${field.id}`, systemPrompt: 'You are an Airtable-style structured content analyst. Return JSON only.', userMessages: [{ role: 'user', content: renderPrompt(field.prompt, entity) }], maxTokens: 1200 });
      const parsed = parseOutput(out.text, field.outputType);
      const saved = await db.aiFieldValue.upsert({ where: { fieldId_entityId: { fieldId, entityId } }, create: { fieldId, entity: field.entity, entityId, value: parsed, reason: typeof parsed === 'object' ? String(parsed.reason || '') : '', status: 'done', agentRunId: out.runId }, update: { value: parsed, reason: typeof parsed === 'object' ? String(parsed.reason || '') : '', status: 'done', agentRunId: out.runId, computedAt: new Date() } });
      if (field.id === 'aif_idea_core_completion' && field.entity === 'idea' && parsed && typeof parsed === 'object') await db.idea.update({ where: { id: entityId }, data: { who: entity.who || parsed.who || null, pain: entity.pain || parsed.pain || null, why: entity.why || parsed.why || null, coreBelief: entity.coreBelief || parsed.core_belief || null } });
      if (field.id === 'aif_idea_idea_score') await db.idea.update({ where: { id: entityId }, data: { score: Math.max(0, Math.min(100, Number(parsed))) } });
      results.push(saved);
    } catch (error) {
      results.push(await db.aiFieldValue.upsert({ where: { fieldId_entityId: { fieldId, entityId } }, create: { fieldId, entity: field.entity, entityId, value: null, reason: String(error), status: 'failed' }, update: { value: null, reason: String(error), status: 'failed', computedAt: new Date() } }));
    }
  }
  return results;
}

