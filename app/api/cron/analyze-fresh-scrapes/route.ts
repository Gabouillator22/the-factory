import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { cronError } from '../../../../lib/cron';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma(); const all = await prisma.scrapedPost.findMany({ where: { views: { not: null } }, select: { views: true } }); const values = all.map((item) => item.views || 0).sort((a, b) => a - b); const median = values[Math.floor(values.length / 2)] || 0;
  const posts = await prisma.scrapedPost.findMany({ where: { aiAnalyzedAt: null, views: { gte: median } }, take: 10, orderBy: { views: 'desc' } }); const results = [];
  for (const post of posts) { const output = await runClaude({ model: 'haiku', agentName: 'scrape-analyzer', trigger: 'cron:analyze-fresh-scrapes', inputRef: { scrapedPostId: post.id }, system: 'Return JSON only: {reusableAngle:string,contentPattern:string}.', prompt: `${post.title || ''}\n${post.summary || ''}` }); const result = JSON.parse(output.text.replace(/```json|```/g, '').trim()); await prisma.scrapedPost.update({ where: { id: post.id }, data: { reusableAngle: result.reusableAngle, aiAnalyzedAt: new Date() } }); results.push({ id: post.id, angle: result.reusableAngle }); }
  return NextResponse.json({ median, processed: results.length, results });
}
