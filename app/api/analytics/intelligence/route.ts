import { NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';

export const dynamic = "force-dynamic";

export async function GET() {
  const prisma = getPrisma();
  const [ideas, hooks, scrapes] = await Promise.all([
    prisma.idea.findMany({ select: { suggestedDestiny: true, funnel: true } }),
    prisma.hook.findMany({ select: { createdAt: true } }),
    prisma.scrapedPost.findMany({ select: { views: true } }),
  ]);
  let channels: any[] = [];
  try { channels = await prisma.channel.findMany({ where: { platform: 'instagram' } }); } catch { /* Optional integration table is not present on every deployment. */ }
  const angles = ideas.reduce((result: Record<string, number>, idea) => { const key = `${idea.suggestedDestiny || 'unclassified'} / ${idea.funnel || 'unassigned'}`; result[key] = (result[key] || 0) + 1; return result; }, {});
  const weeks = hooks.reduce((result: Record<string, number>, hook) => { const date = new Date(hook.createdAt); date.setHours(0, 0, 0, 0); const day = date.getDay() || 7; date.setDate(date.getDate() - day + 1); const key = date.toISOString().slice(0, 10); result[key] = (result[key] || 0) + 1; return result; }, {});
  return NextResponse.json({ angles: Object.entries(angles).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value), hooks: Object.entries(weeks).sort(([a], [b]) => a.localeCompare(b)).map(([week, count]) => ({ week, count })), instagram: channels[0] || null, competitorAverageViews: scrapes.length ? Math.round(scrapes.reduce((sum, post) => sum + (post.views || 0), 0) / scrapes.length) : 0 });
}
