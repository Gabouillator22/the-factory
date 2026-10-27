import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { runClaude } from '../../../../lib/anthropic';
import { readPrompt, parseJson, cleanDashes } from '../../../../lib/writing/layers';
import { buildRulesLayer } from '../../../../lib/writing/prompt';

export async function POST(request: NextRequest) {
  try {
    const { carouselId, slideId, instruction } = await request.json();
    if (!carouselId || !slideId) return NextResponse.json({ error: 'carouselId and slideId are required' }, { status: 400 });

    const db = getPrisma();
    const carousel = await db.carousel.findUnique({ where: { id: carouselId }, include: { piece: true, slides: { orderBy: { position: 'asc' } } } });
    const slide = carousel?.slides.find((item) => item.id === slideId);
    if (!carousel || !slide) return NextResponse.json({ error: 'Carousel or slide not found' }, { status: 404 });

    const context = carousel.slides.map((item) => `${item.position === slide.position ? 'CURRENT' : `SLIDE ${item.position}`}: ${item.headline || ''}\n${item.body || ''}`).join('\n\n');
    const output = await runClaude({
      model: 'sonnet',
      agentName: 'carousel-slide-writer',
      trigger: 'carousel-slide-writer',
      inputRef: { carouselId, slideId },
      system: `${buildRulesLayer("instagram-carousel-writer")}\n\n=====\n\n${readPrompt('formats/carousel.md')}\n\n=====\n\n# TASK (single slide)\nRewrite or complete ONLY the CURRENT slide. Keep it concrete, one idea, distinct from the other slides. Return JSON only: {"headline":string,"body":string,"beat":string}.`,
      prompt: `Rewrite or complete the CURRENT slide in this carousel. Carousel: ${carousel.title || 'Untitled'}\nArchetype: ${carousel.archetype || 'System'}\nPiece context: ${carousel.piece?.title || ''}\nInstruction: ${instruction || 'Make this slide sharper and more useful.'}\n\n${context}`,
    });
    const parsed = parseJson(output.text);
    const updated = await db.slide.update({ where: { id: slideId }, data: { headline: cleanDashes(String(parsed.headline || '')), body: cleanDashes(String(parsed.body || '')), beat: parsed.beat ? String(parsed.beat) : slide.beat } });
    return NextResponse.json({ slide: updated, provider: output.providerId, model: output.modelName });
  } catch (error) {
    const message = String(error);
    return NextResponse.json({ error: message.includes('ANTHROPIC_API_KEY') ? 'Anthropic API key is not configured.' : message }, { status: message.includes('Budget') ? 429 : 500 });
  }
}
