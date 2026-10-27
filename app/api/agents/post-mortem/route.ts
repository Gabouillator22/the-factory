import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { ICP_SHORT } from '../../../../lib/writing/layers';
export async function POST(_: NextRequest) {
  const prisma = getPrisma(); const since = new Date(); since.setDate(since.getDate() - 7); const pieces = await prisma.piece.findMany({ where: { status: 'posted', publishedAt: { gte: since } } });
  const byPlatform: Record<string, number[]> = {}; for (const piece of pieces) for (const platform of piece.platform) (byPlatform[platform] ||= []).push(piece.views || 0);
  const outcomes = []; for (const piece of pieces) { const values = byPlatform[piece.platform[0]] || [0]; const sorted = [...values].sort((a, b) => a - b); const median = sorted[Math.floor(sorted.length / 2)] || 1; const views = piece.views || 0; const verdict = views > median * 2 ? 'hit' : views < median * 0.5 ? 'flop' : 'neutral'; const output = await runClaude({ model: 'haiku', agentName: 'post-mortem', trigger: 'post-mortem', inputRef: { pieceId: piece.id }, system: `Return JSON only: {reasons:string[]}. Pick 1 to 3 reasons ONLY from this list: strong_hook, weak_hook, clear_icp_outcome, no_icp_outcome, good_length, too_long, too_short, strong_structure, no_structure, timely_topic, evergreen_topic, strong_cta, weak_cta, format_fit, format_mismatch, high_value, low_value. ${ICP_SHORT}`, prompt: `Classify reasons for this ${verdict}. Title: ${piece.title || ''}. Hook: ${piece.hookText || ''}. Views: ${views}. Median: ${median}.` }); const parsed = JSON.parse(output.text.replace(/```json|```/g, '').trim()); outcomes.push(await prisma.pieceOutcome.create({ data: { pieceId: piece.id, publishedAt: piece.publishedAt || piece.createdAt, views, likes: piece.likes || 0, saves: piece.saves || 0, shares: piece.shares || 0, verdict, reasons: parsed.reasons || [] } })); }
  return NextResponse.json({ processed: outcomes.length, outcomes });
}
