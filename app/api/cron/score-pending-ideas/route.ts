import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { cronError } from '../../../../lib/cron';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma(); const ideas = await prisma.idea.findMany({ where: { score: null, deletedAt: null }, take: 10 }); const results = [];
  for (const idea of ideas) { const output = await runClaude({ model: 'haiku', agentName: 'score-idea', trigger: 'cron:score-pending-ideas', inputRef: { ideaId: idea.id }, system: 'Return JSON only: {score:number,suggestedDestiny:string}. Score 0-100.', prompt: `${idea.title}\n${idea.rawText || ''}` }); const result = JSON.parse(output.text.replace(/```json|```/g, '').trim()); await prisma.idea.update({ where: { id: idea.id }, data: { score: Math.round(result.score), suggestedDestiny: result.suggestedDestiny } }); results.push({ id: idea.id, score: result.score }); }
  return NextResponse.json({ processed: results.length, results });
}
