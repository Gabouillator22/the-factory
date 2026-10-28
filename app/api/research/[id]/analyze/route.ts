import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../../lib/prisma';
import { runClaude } from '../../../../../lib/anthropic';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function parseJson(text: string) {
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  const db = getPrisma();
  const post = await db.scrapedPost.findUnique({ where: { id: params.id }, include: { transcript: true, competitor: true } });
  if (!post) return NextResponse.json({ error: 'Scraped post not found' }, { status: 404 });
  const transcript = post.transcript?.text?.trim();
  if (!transcript) return NextResponse.json({ error: 'A transcript is required for analysis' }, { status: 422 });

  try {
    const output = await runClaude({
      model: 'sonnet',
      agentName: 'pillar-analyzer',
      trigger: 'research:analyze-transcript',
      inputRef: { scrapedPostId: post.id },
      system: fs.readFileSync(path.join(process.cwd(), 'prompts/core/brand.md'), 'utf8') + '\n\n=====\n\n' + fs.readFileSync(path.join(process.cwd(), 'prompts/pillar/analyze-scraped.md'), 'utf8'),
      prompt: `Analyze this competitor transcript for Gabriel's content research. This analysis is required before the source can become a pillar. Separate these three levels carefully:

1. ANGLE: the original editorial angle or premise of the source, usually the announcement, belief, capability, tension, or claim introduced by the creator. Do not describe the example implementation as the angle. In this example, the angle should be that Claude Code can now create live, shareable artefacts from a prompt, not that someone built a credit-card tracker.
2. BIG IDEA: the broader reusable concept that could generate many original pieces. It should be more general than this specific Reel, such as "Claude can now generate artefacts" or "AI tools can create functional outputs, not just text".
3. SPECIFIC EXAMPLE: the concrete demonstration used in this post, such as building a credit-card benefits tracker.

Also extract a rewritten strategic title, who it is for, the pain/problem, why the idea works, the actual or inferred hook, the hook pattern, useful formats, key claims, CTA, confidence, and whether it is worth turning into a pillar. Do not rewrite the competitor into a final script. Separate what is explicitly present from what is an interpretation.

Creator: ${post.competitor?.name || 'Unknown'}
Title: ${post.title || 'Untitled'}
Caption: ${post.summary || 'None'}
Transcript:
${transcript.slice(0, 12000)}`,
    });
      const analysis = parseJson(output.text);
      const required = ['title', 'bigIdea', 'angle', 'specificExample', 'who', 'pain', 'why', 'hook', 'hookPattern', 'cta'];
      for (const key of required) if (typeof analysis[key] !== 'string') analysis[key] = '';
      if (!Array.isArray(analysis.contentFormats)) analysis.contentFormats = [];
      if (!Array.isArray(analysis.keyClaims)) analysis.keyClaims = [];
      analysis.confidence = Math.max(0, Math.min(1, Number(analysis.confidence) || 0));
      const pillar = analysis.pillar && typeof analysis.pillar === 'object' ? analysis.pillar : {};
      analysis.pillar = {
        title: String(pillar.title || analysis.title || '').trim(),
        idea: String(pillar.idea || analysis.bigIdea || analysis.main_idea || '').trim(),
        angle: String(pillar.angle || analysis.angle || '').trim(),
        target: String(pillar.target || analysis.who || analysis.audience || '').trim(),
      };
      if (!analysis.pillar.title || !analysis.pillar.idea || !analysis.pillar.angle) throw new Error('The analyzer returned an incomplete pillar proposal');
      // Keep the flat fields used by the research UI in sync with the canonical pillar proposal.
      analysis.title = analysis.title || analysis.pillar.title;
      analysis.bigIdea = analysis.bigIdea || analysis.pillar.idea;
      analysis.angle = analysis.angle || analysis.pillar.angle;
      analysis.who = analysis.who || analysis.pillar.target;
      analysis.summary = analysis.summary || analysis.specificExample || analysis.pillar.idea;
      analysis.recommendation = analysis.recommendation || 'Worth considering as a pillar';
    const updated = await db.scrapedPost.update({ where: { id: post.id }, data: { aiAnalysis: analysis, reusableAngle: String(analysis.angle || post.reusableAngle || ''), aiAnalyzedAt: new Date() } });
    return NextResponse.json({ analysis: updated.aiAnalysis, analyzedAt: updated.aiAnalyzedAt, runId: output.runId });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getPrisma();
    const post = await db.scrapedPost.findUnique({ where: { id: params.id } });
    if (!post) return NextResponse.json({ error: 'Scraped post not found' }, { status: 404 });
    const incoming = (await request.json()).analysis;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return NextResponse.json({ error: 'Analysis edits are required' }, { status: 400 });
    const current = post.aiAnalysis && typeof post.aiAnalysis === 'object' ? post.aiAnalysis as Record<string, any> : {};
    const textFields = ['title', 'bigIdea', 'specificExample', 'summary', 'angle', 'who', 'audience', 'pain', 'why', 'hook', 'hookPattern', 'cta', 'recommendation'];
    const analysis: Record<string, any> = { ...current };
    for (const key of textFields) if (typeof incoming[key] === 'string') analysis[key] = incoming[key].slice(0, 12000);
    for (const key of ['contentFormats', 'keyClaims']) if (Array.isArray(incoming[key])) analysis[key] = incoming[key].filter((value: unknown): value is string => typeof value === 'string').slice(0, 100).map((value: string) => value.slice(0, 2000));
    const incomingPillar = incoming.pillar && typeof incoming.pillar === 'object' ? incoming.pillar : {};
    const oldPillar = current.pillar && typeof current.pillar === 'object' ? current.pillar : {};
    const pillar = { ...oldPillar };
    for (const key of ['title', 'idea', 'angle', 'target']) if (typeof incomingPillar[key] === 'string') pillar[key] = incomingPillar[key].slice(0, 12000);
    // Keep the proposal and the visible analysis aligned so pillar creation uses the user's corrections.
    const choose = (flatKey: string, pillarKey: string, fallback: string) => {
      const flatChanged = typeof incoming[flatKey] === 'string' && incoming[flatKey] !== current[flatKey];
      const proposalChanged = typeof incomingPillar[pillarKey] === 'string' && incomingPillar[pillarKey] !== oldPillar[pillarKey];
      if (flatChanged) return incoming[flatKey].slice(0, 12000);
      if (proposalChanged) return incomingPillar[pillarKey].slice(0, 12000);
      return String(current[flatKey] ?? oldPillar[pillarKey] ?? fallback);
    };
    pillar.title = analysis.title = choose('title', 'title', '');
    pillar.idea = analysis.bigIdea = choose('bigIdea', 'idea', '');
    pillar.angle = analysis.angle = choose('angle', 'angle', '');
    pillar.target = analysis.who = choose('who', 'target', '');
    analysis.pillar = pillar;
    const updated = await db.scrapedPost.update({ where: { id: post.id }, data: { aiAnalysis: analysis, reusableAngle: analysis.angle || null } });
    return NextResponse.json({ analysis: updated.aiAnalysis });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 400 });
  }
}
