import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { runClaude } from "../../../../lib/anthropic";
import { ICP_SHORT } from '../../../../lib/writing/layers';
export async function POST(request: NextRequest) {
  try {
    const { competitorId } = await request.json();
    const db = getPrisma();
    const creator = await db.competitor.findUnique({
      where: { id: competitorId },
      include: { scraped: { orderBy: { views: "desc" }, take: 100 } },
    });
    if (!creator)
      return NextResponse.json({ error: "Creator not found" }, { status: 404 });
    const out = await runClaude({
      model: "sonnet",
      agentName: "creator-brief",
      trigger: "creator-brief",
      inputRef: { competitorId },
      system:
        `You are a competitor intelligence analyst for Gabriel. ${ICP_SHORT}\nRespond in structured English Markdown with the sections Summary, Hook patterns, Main angles, What to take for Gabriel's ICP (concrete, applicable), and What to avoid. Ideas are inspiration: Gabriel always reworks them with his own opinion, never copies.`,
      prompt: `Analyse ${creator.name || "this creator"}:\n${creator.scraped.map((p) => `${p.title || ""} | ${p.summary || ""} | ${p.views || 0} views`).join("\n")}`,
    });
    const key = `creator_brief_${competitorId}`;
    const body = { body: out.text, generatedAt: new Date().toISOString() };
    await db.setting.upsert({
      where: { key },
      update: { value: body },
      create: { key, value: body },
    });
    return NextResponse.json(body);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
