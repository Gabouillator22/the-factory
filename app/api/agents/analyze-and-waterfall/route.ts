import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { runClaude } from "../../../../lib/anthropic";
import { IDEA_SYSTEM } from "../../../../lib/writing/layers";
export async function POST(request: NextRequest) {
  try {
    const { sourceType, sourceId } = await request.json();
    const db = getPrisma();
    let context = "";
    let sourceRef = sourceId;
    let platform: any = "instagram";
    if (sourceType === "scraped") {
      const p = await db.scrapedPost.findUnique({ where: { id: sourceId } });
      if (!p)
        return NextResponse.json(
          { error: "Source not found" },
          { status: 404 },
        );
      context = `Title: ${p.title}\nSummary: ${p.summary}\nAngle: ${p.reusableAngle}`;
      sourceRef = p.url || sourceId;
      platform = p.platform;
    } else {
      const p = await db.piece.findUnique({ where: { id: sourceId } });
      if (!p)
        return NextResponse.json(
          { error: "Source not found" },
          { status: 404 },
        );
      context = `Title: ${p.title}\nHook: ${p.hookText}`;
      platform = p.platform[0] || "instagram";
    }
    const out = await runClaude({
      model: "sonnet",
      agentName: "analyze-and-waterfall",
      trigger: "analyze-and-waterfall",
      inputRef: { sourceType, sourceId },
      system: `${IDEA_SYSTEM}\nReturn only a JSON array of 5 objects {title,rawText}. Propose original adjacent angles, never simple rewrites.`,
      prompt: `Source:\n${context}\nPropose 5 distinct derived ideas for Gabriel.`,
    });
    const ideas = JSON.parse(out.text.replace(/```json|```/g, "").trim()).slice(
      0,
      5,
    );
    return NextResponse.json({ sourceRef, platform, ideas });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
