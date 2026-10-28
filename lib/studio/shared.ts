// Client-safe pieces of the Carousel Studio (no database or filesystem access).
type ProviderId = 'higgsfield-cli' | 'mock';
export type GenerationMode = { id: string; label: string; model: string; provider: ProviderId; hint: string; typography: boolean; gptParams: boolean; needsSoul?: boolean };
export const MODES: GenerationMode[] = [
  { id: 'typography', label: 'Typography · GPT Image 2', model: 'gpt_image_2', provider: 'higgsfield-cli', hint: 'Best for slides where the text is the design. Renders the exact words, also with style references attached. About 0.5 credit at 1k / low.', typography: true, gptParams: true },
  { id: 'typography25', label: 'Typography · GPT Image 2.5', model: 'gpt_image_2_5', provider: 'higgsfield-cli', hint: 'Newer GPT Image. Same job, try it when 2 misses.', typography: true, gptParams: true },
  { id: 'ideogram', label: 'Typography · Ideogram 4.5', model: 'ideogram_4_5', provider: 'higgsfield-cli', hint: 'Strong lettering and poster layouts.', typography: true, gptParams: false },
  { id: 'style', label: 'Reference & style · Nano Banana Pro', model: 'nano_banana_pro', provider: 'higgsfield-cli', hint: 'Follows reference images closely but can break long words across lines. Default 2k output, about 2.5 credits per image.', typography: false, gptParams: false },
  { id: 'fast', label: 'Fast draft · Nano Banana 2', model: 'nano_banana_flash', provider: 'higgsfield-cli', hint: 'Cheap and quick for trying ideas.', typography: false, gptParams: false },
  { id: 'soul', label: 'Photo · Soul 2.0 (you in frame)', model: 'text2image_soul_v2', provider: 'higgsfield-cli', hint: 'Needs your Soul ID. Photographic people and scenes.', typography: false, gptParams: false, needsSoul: true },
  { id: 'draft', label: 'Placeholder · no credits', model: 'mock', provider: 'mock', hint: 'Colored placeholder. Test the flow without spending credits.', typography: false, gptParams: false },
];
export const modeById = (id?: string) => MODES.find((m) => m.id === id) || MODES[0];

export const DEFAULT_BRIEF = 'Swiss-poster typographic style: huge bold lowercase Helvetica-like type, high contrast (white on black or black on kraft paper), generous negative space, one red accent (a thin line or a dot). No gradients, no stock imagery, no logos, no extra labels or captions beyond the text given.';
export const DEFAULT_ASPECT = '4:5';

export function buildSlidePrompt(slide: any, index: number, total: number, brief: string, aspect = DEFAULT_ASPECT, hasReferences = false) {
  const role = index === 0 ? 'cover / hook slide' : index === total - 1 ? 'closing slide with the call to action' : 'content slide';
  const text = [slide.headline && `headline: "${slide.headline}"`, slide.body && `supporting text: "${slide.body}"`].filter(Boolean).join('; ');
  return [
    `Instagram carousel slide ${index + 1} of ${total}, ${aspect} portrait, ${role}.`,
    text ? `Render exactly this text on the slide, spelled exactly as written, no other words or labels: ${text}.` : 'No text on this slide.',
    hasReferences ? 'REFERENCE IMAGES ARE ATTACHED: use them ONLY as a style reference (palette, type feel, layout rhythm, texture). Do NOT reuse or copy any of their words, numbers, logos or exact composition. Create a NEW slide whose only text is the text given above.' : '',
    `Design: ${brief}`,
    slide.layoutNotes ? `Layout: ${slide.layoutNotes}` : '',
    'Large legible typography, strong hierarchy, readable on a phone, consistent with the other slides of the same carousel. No watermark, no logos.',
  ].filter(Boolean).join('\n');
}

