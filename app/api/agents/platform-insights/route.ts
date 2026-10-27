import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { runClaude } from "../../../../lib/anthropic";
import { ICP_SHORT } from '../../../../lib/writing/layers';

export async function POST(request: NextRequest) {
  const { platform } = await request.json();
  const db = getPrisma();
  const pieces = await db.piece.findMany({
    where: { platform: { has: platform }, deletedAt: null },
    take: 100,
    select: {
      title: true,
      format: true,
      status: true,
      views: true,
      likes: true,
    },
  });
  const result = await runClaude({
    agentName: "platform-insights",
    system:
      `You are a content analyst for Gabriel. ${ICP_SHORT}\nHis daily plan: Instagram 5 Reels and 2 Carousels, X 8 posts and 2 threads, YouTube 2 videos a week. Respond in concise English Markdown: what is working, what is not, and the 3 concrete changes to make this week for his ICP. Do not invent numbers.`,
    prompt: JSON.stringify({ platform, pieces }),
    model: "sonnet",
    trigger: "platform-insights",
    inputRef: { platform },
  });
  await db.setting.upsert({
    where: {
      key: `platform_insights_${platform}_${new Date().toISOString().slice(0, 10)}`,
    },
    update: { value: result.text },
    create: {
      key: `platform_insights_${platform}_${new Date().toISOString().slice(0, 10)}`,
      value: result.text,
    },
  });
  return NextResponse.json({ markdown: result.text });
}
