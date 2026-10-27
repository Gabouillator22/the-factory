import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { runClaude } from "../../../../lib/anthropic";
import { readPrompt, parseJson, cleanDashes } from "../../../../lib/writing/layers";
import { buildRulesLayer } from "../../../../lib/writing/prompt";
export async function POST(request: NextRequest) {
  try {
    const {
      transcript,
      targetPlatform = "instagram",
      sourceId,
    } = await request.json();
    if (!transcript?.trim())
      return NextResponse.json(
        { error: "Transcript required" },
        { status: 400 },
      );
    const out = await runClaude({
      model: "sonnet",
      agentName: "transcript-to-piece",
      trigger: "transcript-to-piece",
      inputRef: { sourceId, targetPlatform },
      // Always writes a talking-head script here (formats/reel.md), whatever targetPlatform ends up
      // stored as, so it always gets the Mariah structural patterns too, same as instagram-reel-writer.
      system: `${buildRulesLayer("instagram-reel-writer")}\n\n=====\n\n${readPrompt("formats/reel.md")}\n\n=====\n\n# TASK (transcript mode)\nYou receive a transcript. Extract its substance and write an ORIGINAL script for ${targetPlatform} in Gabriel's voice. Never copy its sentences. Never present the speaker's personal stories or results as Gabriel's. Because there is no locked hook, you also write the hook (17 to 30 words, a claim plus stakes or a promise). Return JSON only: {"title":string,"hook":string,"body":string,"cta_keyword":string,"cta_promise":string}. body excludes the hook and the CTA.`,
      prompt: `TRANSCRIPT:\n${String(transcript).slice(0, 12000)}\n\nLENGTH_SECONDS: 60\nWORD_RANGE: 168-288`,
    });
    const x = parseJson(out.text), db = getPrisma();
    const kw = String(x.cta_keyword || "GUIDE").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "GUIDE";
    const hook = cleanDashes(String(x.hook || "").trim());
    const body = cleanDashes(String(x.body || "").trim());
    if (!hook || !body) throw new Error("The writing agent returned no usable script");
    const cta = `Comment "${["COMMENT", "DM"].includes(kw) ? "GUIDE" : kw}" and I'll send you the exact ${String(x.cta_promise || "checklist for this").replace(/^(the|a|an)\s+/i, "").replace(/[.\s]+$/, "")}.`;
    x.title = x.title || hook; x.hookText = hook; x.body = [hook, body, cta].join("\n\n");
    const piece = await db.piece.create({
      data: {
        title: String(x.title),
        hookText: String(x.hookText),
        format:
          targetPlatform === "youtube"
            ? "youtube_long"
            : targetPlatform === "x"
              ? "tweet"
              : "short",
        platform: [targetPlatform],
        status: "scripted",
        tags: sourceId ? [`transcript:${sourceId}`] : [],
        createdBy: "agent",
      },
    });
    const script = await db.script.create({
      data: {
        pieceId: piece.id,
        body: String(x.body),
        onScreenText: [],
        wordCount: String(x.body).split(/\s+/).length,
      },
    });
    return NextResponse.json({ piece, script });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
