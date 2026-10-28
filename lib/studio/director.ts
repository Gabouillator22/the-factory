import { callLlm } from '../llm/call';
import { getPrisma } from '../prisma';
import { buildRulesLayer } from '../writing/prompt';
import { getBundle, MODES } from './carousel';

// The carousel director: a chat agent scoped to one carousel and (optionally) the slide the user is
// looking at. It never generates images itself. It proposes designs, copy and elements as cards; the
// user validates a card and only then does the studio spend Higgsfield credits.

export type Proposal = { id: string; kind: 'design' | 'copy' | 'element'; title: string; description: string; prompt: string; headline: string; body: string; mode: string };

const schema = {
  type: 'object', additionalProperties: false,
  properties: {
    reply: { type: 'string' },
    proposals: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { kind: { type: 'string', enum: ['design', 'copy', 'element'] }, title: { type: 'string' }, description: { type: 'string' }, prompt: { type: 'string' }, headline: { type: 'string' }, body: { type: 'string' }, mode: { type: 'string' } }, required: ['kind', 'title', 'description', 'prompt', 'headline', 'body', 'mode'] } },
  },
  required: ['reply', 'proposals'],
};

const DIRECTOR = `# AGENT: carousel director (chat inside the Carousel Studio)

You work with Gabriel on ONE Instagram carousel, slide by slide, like a creative director sitting next to him. You do NOT generate images. You propose, he validates, then the studio sends the approved prompt to Higgsfield.

## What you receive
CAROUSEL (title, design brief, all slides with their copy), the SELECTED SLIDE (copy, current image prompt, versions so far) and the conversation so far.

## How to answer
- Short, direct reply in "reply" (2 to 5 sentences, plain words, no hype, no em dashes). Say what you recommend and why.
- Put concrete options in "proposals" (2 or 3, fewer if one is clearly right, none when he only asked a question):
  - kind "design": a full alternative look for the selected slide. "prompt" is a COMPLETE image-generation prompt: 4:5 portrait, the exact words to render (spelled exactly), layout, type treatment, colors, negative space, mood. It must stay consistent with the design brief and with the other slides, unless he asks to change the look.
  - kind "element": one added element (a diagram, an accent, an illustration, a framing device). "prompt" is the full prompt of the slide including that element.
  - kind "copy": rewritten text for the slide. Fill "headline" and "body". Same voice as his other slides, no invented facts, numbers or results.
  - "mode" must be one of the available generation modes: use "typography" when the slide's text is the design, "style" when he attached a reference to copy the look of, "fast" for cheap tests, "soul" only for photos with him in frame, "draft" for free placeholders.
- For "design" and "element" proposals leave "headline" and "body" as empty strings. For "copy" proposals leave "prompt" as an empty string.
- Titles are 2 to 5 words. Descriptions are one sentence on what the viewer will see.
- If a slide is locked, say so and do not propose changes to it unless he explicitly asks.
- Never promise results from a model you have not run. Text rendering can fail: tell him to check the text after generation.
- Carousel rules: one idea per slide, hook slide stops the scroll, last slide has one clear action, readable on a phone.`;

export async function askDirector(carouselId: string, message: string, slideId?: string) {
  const db: any = getPrisma();
  const bundle = await getBundle(carouselId);
  if (!bundle) throw new Error('Carousel not found');
  const selected = bundle.slides.find((s: any) => s.id === slideId) || null;
  const slideLine = (s: any, i: number) => `${i + 1}. [${s.locked ? 'locked' : 'open'}] "${s.headline || ''}" / "${s.body || ''}"${s.layoutNotes ? ` (layout: ${s.layoutNotes})` : ''}`;
  const current = selected?.versions.find((v: any) => v.id === selected.currentVersionId);
  const context = [
    `CAROUSEL: ${bundle.carousel.title || 'Untitled'} (${bundle.carousel.archetype || 'no archetype'}, ${bundle.carousel.aspect})`,
    bundle.carousel.piece?.title ? `SOURCE PIECE: ${bundle.carousel.piece.title}` : '',
    `DESIGN BRIEF: ${bundle.design.brief}`,
    `AVAILABLE MODES: ${MODES.map((m) => `${m.id} (${m.label})`).join('; ')}`,
    `SLIDES:\n${bundle.slides.map(slideLine).join('\n') || '(no slides yet)'}`,
    selected ? `SELECTED SLIDE: number ${bundle.slides.indexOf(selected) + 1}, ${selected.locked ? 'LOCKED' : 'open'}, ${selected.versions.length} version(s) so far${current?.prompt?.prompt ? `\nCURRENT IMAGE PROMPT:\n${current.prompt.prompt}` : ''}` : 'SELECTED SLIDE: none (general question about the whole carousel)',
  ].filter(Boolean).join('\n\n');

  const history = bundle.chat.slice(-10).map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' as const : 'user' as const, content: m.content }));
  await db.carouselChatMessage.create({ data: { carouselId, role: 'user', content: message, toolCalls: slideId ? { slideId } : undefined } });
  const out = await callLlm({
    agentName: 'carousel-director', trigger: 'carousel-studio-chat', inputRef: { carouselId, slideId: slideId || null },
    systemPrompt: `${buildRulesLayer('instagram-carousel-writer')}\n\n=====\n\n${DIRECTOR}`,
    userMessages: [...history, { role: 'user', content: `${context}\n\nGABRIEL: ${message}` }],
    jsonSchema: schema, temperature: 0.7, maxTokens: 2500,
  });
  let parsed: any = {};
  try { parsed = JSON.parse(out.text.replace(/```json|```/g, '').trim()); } catch { const m = out.text.match(/\{[\s\S]*\}/); parsed = m ? JSON.parse(m[0]) : { reply: out.text, proposals: [] }; }
  const modeIds = new Set(MODES.map((m) => m.id));
  const proposals: Proposal[] = (Array.isArray(parsed.proposals) ? parsed.proposals : []).slice(0, 3).map((p: any, i: number) => ({
    id: `${Date.now()}-${i}`, kind: ['design', 'copy', 'element'].includes(p.kind) ? p.kind : 'design', title: String(p.title || 'Option').slice(0, 80), description: String(p.description || ''),
    prompt: String(p.prompt || ''), headline: String(p.headline || ''), body: String(p.body || ''), mode: modeIds.has(p.mode) ? p.mode : 'typography',
  }));
  const reply = String(parsed.reply || '').replace(/[—–]/g, ',').trim() || 'Here are some options.';
  await db.carouselChatMessage.create({ data: { carouselId, role: 'assistant', content: reply, toolCalls: { slideId: slideId || null, proposals } } });
  return { reply, proposals };
}
