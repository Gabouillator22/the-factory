import { callLlm } from '../llm/call';
import { getPrisma } from '../prisma';
import { compareSlideText, advanceState, initialCarouselState, validatePromptSet } from './studio';
import { generateImage, ProviderId } from '../images/provider';

type RunRow = any;
const roles = ['hook', 'context', 'build', 'tension', 'payoff', 'cta'];
const safeJson = (text: string) => { try { return JSON.parse(text.replace(/```json|```/g, '').trim()); } catch { return null; } };
const artifact = async (db: any, runId: string, kind: string, content: unknown, approved = false) => { const previous = await db.carouselArtifact.findFirst({ where: { runId, kind }, orderBy: { version: 'desc' } }); return db.carouselArtifact.create({ data: { runId, kind, version: (previous?.version || 0) + 1, content: typeof content === 'string' ? content : JSON.stringify(content, null, 2), approved } }); };

async function agent(run: RunRow, name: string, systemPrompt: string, prompt: string, fallback: unknown) {
  const db = getPrisma();
  const started = Date.now();
  try {
    const output = await callLlm({ agentName: name, trigger: 'carousel-pipeline', inputRef: { runId: run.id, stage: run.stage }, systemPrompt, userMessages: [{ role: 'user', content: prompt }], maxTokens: 3000 });
    await db.carouselRunStep.create({ data: { runId: run.id, agent: name, status: 'done', durationMs: Date.now() - started, outputRef: { provider: output.providerId, model: output.modelName, runId: output.runId } } });
    return safeJson(output.text) ?? output.text;
  } catch (error) {
    await db.carouselRunStep.create({ data: { runId: run.id, agent: name, status: 'fallback', durationMs: Date.now() - started, error: String(error).slice(0, 600), outputRef: { fallback: true } } });
    return fallback;
  }
}

function fallbackSlides(title: string, count: number) { const base = title.trim() || 'the system behind the result'; return Array.from({ length: count }, (_, index) => ({ headline: index === 0 ? base.toLowerCase() : `${roles[index % roles.length]}: make the next step obvious`, body: index === 0 ? 'a clear idea, turned into a sequence you can review before anything gets generated.' : 'keep one idea on the frame. remove the extra claim. make the next action visible.', beat: roles[index % roles.length] })); }

export async function executeCarouselRun(runId: string) {
  const db = getPrisma();
  const run = await db.carouselRun.findUnique({ where: { id: runId }, include: { carousel: { include: { slides: { orderBy: { position: 'asc' } }, piece: { include: { idea: true } } } } } });
  if (!run) throw new Error('Run not found');
  if (['complete', 'cancelled'].includes(run.status)) return run;
  const settings = (run.settings || {}) as any;
  const count = Math.max(1, Math.min(10, Number(settings.slideCount || 7)));
  const title = run.carousel.title || run.carousel.piece?.title || '';
  const source = run.carousel.piece?.idea?.rawText || run.carousel.piece?.angle || '';
  const state: any = run.state && Object.keys(run.state as object).length ? run.state : initialCarouselState(run.mode as any, count);
  let current = { ...state, status: 'running' };
  const system = 'You are a carousel OS agent. Follow the supplied carousel rules. Do not invent facts, numbers, testimonials, names, or claims. Keep copy lowercase by default and compressed. Return JSON only when asked.';
  if (current.stage === 'intake') {
    const brief = await agent(run, 'carousel-intake-agent', `${system}\nNormalize a raw idea into a brief. Do not write a hook.`, JSON.stringify({ title, source, settings }), { title, source, niche: 'not supplied', intent: 'make the idea concrete without adding claims' });
    await artifact(db, runId, 'brief', brief, true);
    const strategy = await agent(run, 'narrative-architect', `${system}\nDefine the angle, narrative arc, slide roles, and approval notes.`, JSON.stringify({ brief, slideCount: count }), { angle: title, narrative: 'hook → context → build → tension → payoff → cta', slide_roles: Array.from({ length: count }, (_, i) => roles[i % roles.length]) });
    await artifact(db, runId, 'strategy', strategy, false);
    current = { ...current, stage: 'strategy', status: run.mode === 'autopilot-draft' ? 'running' : 'waiting_approval', next_action: run.mode === 'autopilot-draft' ? 'run strategy' : 'approve strategy', approvals: { ...current.approvals, strategy: run.mode === 'autopilot-draft' } };
  } else if (current.stage === 'strategy') {
    const strategy = await db.carouselArtifact.findFirst({ where: { runId, kind: 'strategy' }, orderBy: { version: 'desc' } });
    if (!strategy || !current.approvals?.strategy) return run;
    const slides = await agent(run, 'carousel-copywriter', `${system}\nWrite slide copy after the strategy is approved. Lowercase by default. Return {slides:[{headline,body,beat}]}.`, `${strategy.content}\nSource material: ${source}\nTitle: ${title}\nSlide count: ${count}`, { slides: fallbackSlides(title, count) });
    const normalized = Array.isArray((slides as any)?.slides) ? (slides as any).slides : fallbackSlides(title, count);
    await db.slide.deleteMany({ where: { carouselId: run.carouselId } });
    await db.$transaction(normalized.slice(0, count).map((slide: any, index: number) => db.slide.create({ data: { carouselId: run.carouselId, position: index, headline: String(slide.headline || ''), body: String(slide.body || ''), beat: String(slide.beat || roles[index % roles.length]), mode: settings.textMode || 'model-rendered', status: 'copy_draft' } })));
    await artifact(db, runId, 'copy', { slides: normalized }, false);
    current = { ...current, stage: 'copy', status: run.mode === 'autopilot-draft' ? 'running' : 'waiting_approval', next_action: run.mode === 'autopilot-draft' ? 'run copy' : 'approve copy', approvals: { ...current.approvals, copy: run.mode === 'autopilot-draft' } };
  } else if (current.stage === 'copy') {
    const slides = await db.slide.findMany({ where: { carouselId: run.carouselId }, orderBy: { position: 'asc' } });
    const visuals = await agent(run, 'visual-system-director', `${system}\nDefine one global visual system and per-slide frame directions. References inform style only; never reproduce copy, logos, faces, or distinctive artwork.`, JSON.stringify({ title, slides, aspect: settings.aspect || '4:5' }), { palette: ['#111111', '#f3f3f0', '#d85a43'], typography: 'large compressed sans-serif, lowercase', negative_space: 'reserve clear space around the headline', motifs: ['one accent line', 'small corner labels'], forbidden: ['generic AI imagery', 'logos from references', 'unapproved faces'] });
    await artifact(db, runId, 'visuals', visuals, false);
    current = { ...current, stage: 'visuals', status: run.mode === 'autopilot-draft' ? 'running' : 'waiting_approval', next_action: run.mode === 'autopilot-draft' ? 'run visuals' : 'approve visuals', approvals: { ...current.approvals, visuals: run.mode === 'autopilot-draft' } };
  } else if (current.stage === 'visuals') {
    const visuals = await db.carouselArtifact.findFirst({ where: { runId, kind: 'visuals' }, orderBy: { version: 'desc' } });
    const slides = await db.slide.findMany({ where: { carouselId: run.carouselId }, orderBy: { position: 'asc' } });
    const prompts = await agent(run, 'json-prompt-engineer', `${system}\nReturn a JSON array with slide_number, slide_role, headline, body_copy, visual_system, reference_style_teardown, negative_space_location, typography_instructions, camera_settings, lighting, materials, environment, composition, quality_include, quality_avoid, failure_modes.`, JSON.stringify({ visuals: visuals?.content, slides, aspect: settings.aspect || '4:5' }), slides.map((slide: any, index: number) => ({ slide_number: index + 1, slide_role: roles[index % roles.length], headline: slide.headline || '', body_copy: slide.body || '', visual_system: 'approved visual system', reference_style_teardown: 'style only; no reproduction', negative_space_location: 'top third', typography_instructions: 'render exact lowercase copy, high contrast, no substitutions', camera_settings: { lens: '50mm', framing: 'editorial poster', aspect_ratio: settings.aspect || '4:5' }, lighting: 'controlled studio light', materials: ['paper', 'ink'], environment: 'minimal editorial set', composition: 'single focal subject with negative space', quality_include: ['exact text', 'legible type'], quality_avoid: ['garbled text', 'logos', 'watermarks'], failure_modes: ['text substitution', 'clutter'] })));
    const valid = validatePromptSet(prompts);
    const promptData = valid.ok ? valid.data : prompts;
    await artifact(db, runId, 'prompts', promptData, false);
    current = { ...current, stage: 'generation', status: 'running', next_action: 'generate approved prompts' };
  } else if (current.stage === 'generation') {
    const promptArtifact = await db.carouselArtifact.findFirst({ where: { runId, kind: 'prompts' }, orderBy: { version: 'desc' } });
    const prompts = safeJson(promptArtifact?.content || '[]') || [];
    const provider: ProviderId = settings.imageProvider === 'higgsfield-cli' ? 'higgsfield-cli' : 'mock';
    const slides = await db.slide.findMany({ where: { carouselId: run.carouselId }, orderBy: { position: 'asc' } });
    for (let index = 0; index < slides.length; index += 1) {
      const slide = slides[index]; if (slide.locked) continue;
      const prompt = prompts[index] || { headline: slide.headline, body_copy: slide.body, composition: 'editorial poster with negative space' };
      const image = await generateImage(provider, { carouselId: run.carouselId, label: `slide-${String(index + 1).padStart(2, '0')}`, model: settings.model || undefined, aspect: settings.aspect || '4:5', resolution: '2k', prompt: JSON.stringify(prompt) });
      const version = await db.slideVersion.create({ data: { slideId: slide.id, version: (await db.slideVersion.count({ where: { slideId: slide.id } })) + 1, copy: { headline: slide.headline, body_copy: slide.body }, jsonPrompt: prompt, imageGenerationId: image.generationId, renderPath: image.localPath, textMode: settings.textMode || 'model-rendered', createdBy: 'agent', note: `generated by ${provider}` } });
      await db.slide.update({ where: { id: slide.id }, data: { currentVersionId: version.id, status: 'generated' } });
    }
    current = { ...current, stage: 'qa', status: 'running', next_action: 'run qa', approvals: { ...current.approvals, qa: false } };
    await db.carouselRun.update({ where: { id: runId }, data: { stage: current.stage, status: current.status, state: current } });
    return executeCarouselRun(runId);
  } else if (current.stage === 'qa') {
    const slides = await db.slide.findMany({ where: { carouselId: run.carouselId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } }, orderBy: { position: 'asc' } });
    const findings = slides.map((slide: any) => ({ slide: (slide.position || 0) + 1, text: compareSlideText({ headline: slide.headline || '', body_copy: slide.body || '' }, ''), provider: slide.versions[0]?.textMode === 'composited' ? 'composited' : 'model-rendered' }));
    await artifact(db, runId, 'qa', { passed: findings.every((finding: any) => finding.text.matches), findings, note: 'Empty OCR input is intentional for mock/offline assets; model-rendered text must be checked with vision before export.' }, false);
    current = run.mode === 'autopilot-draft' ? { ...current, stage: 'export', status: 'running', next_action: 'export draft', approvals: { ...current.approvals, qa: true } } : { ...current, status: 'waiting_approval', next_action: 'approve qa', approvals: { ...current.approvals, qa: false } };
    if (run.mode === 'autopilot-draft') { await db.carouselRun.update({ where: { id: runId }, data: { stage: current.stage, status: current.status, state: current } }); return executeCarouselRun(runId); }
  } else if (current.stage === 'export') {
    current = { ...current, status: 'complete', next_action: 'download export' };
  }
  const updated = await db.carouselRun.update({ where: { id: runId }, data: { stage: current.stage, status: current.status, state: current } });
  if (run.mode === 'autopilot-draft' && updated.status === 'running') return executeCarouselRun(runId);
  return updated;
}
