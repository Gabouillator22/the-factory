import fs from 'fs';
import path from 'path';
import { getPrisma } from '../prisma';
import { generateImage, storageRoot } from '../images/provider';
import { MODES, modeById, DEFAULT_BRIEF, DEFAULT_ASPECT, buildSlidePrompt } from './shared';
export { MODES, modeById, DEFAULT_BRIEF, DEFAULT_ASPECT, buildSlidePrompt } from './shared';

// Carousel Studio core: slide-level generation through Higgsfield, versions (history), design brief,
// templates and library. Tables: carousels, slides, slide_versions, image_generations, design_systems,
// carousel_chat_messages, carousel_memory (all created by migration/add-carousel-studio.js).

export const relPath = (abs?: string | null) => (abs ? path.relative(storageRoot(), abs) : null);
export const assetUrl = (abs?: string | null) => (abs ? `/api/studio/asset?p=${encodeURIComponent(path.relative(storageRoot(), abs))}` : null);
export const resolveAsset = (rel: string) => { const abs = path.resolve(storageRoot(), rel); return abs.startsWith(storageRoot() + path.sep) && fs.existsSync(abs) ? abs : null; };

// ---- concurrency: at most 3 Higgsfield jobs at once, the rest wait their turn
let active = 0; const waiting: Array<() => void> = [];
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 3) await new Promise<void>((r) => waiting.push(r));
  active++;
  try { return await fn(); } finally { active--; waiting.shift()?.(); }
}

export async function ensureDesign(carouselId: string, brief?: string) {
  const db: any = getPrisma();
  const c = await db.carousel.findUnique({ where: { id: carouselId } });
  if (!c) throw new Error('Carousel not found');
  if (c.designSystemId) {
    const d = await db.designSystem.findUnique({ where: { id: c.designSystemId } });
    if (d) { if (brief == null) return d; return db.designSystem.update({ where: { id: d.id }, data: { spec: { ...(d.spec || {}), brief }, version: d.version + 1 } }); }
  }
  const d = await db.designSystem.create({ data: { name: `${c.title || 'Carousel'} design`, spec: { brief: brief ?? DEFAULT_BRIEF }, isDefault: false } });
  await db.carousel.update({ where: { id: carouselId }, data: { designSystemId: d.id } });
  return d;
}

export async function getBundle(carouselId: string) {
  const db: any = getPrisma();
  const c = await db.carousel.findUnique({ where: { id: carouselId }, include: { slides: { orderBy: { position: 'asc' } }, piece: { select: { id: true, title: true, hookText: true } } } });
  if (!c) return null;
  const slideIds = c.slides.map((s: any) => s.id);
  const versions = slideIds.length ? await db.slideVersion.findMany({ where: { slideId: { in: slideIds } }, orderBy: { version: 'desc' } }) : [];
  const genIds = versions.map((v: any) => v.imageGenerationId).filter(Boolean);
  const gens = genIds.length ? await db.imageGeneration.findMany({ where: { id: { in: genIds } } }) : [];
  const genById = new Map<string, any>(gens.map((g: any) => [g.id, g]));
  const design = c.designSystemId ? await db.designSystem.findUnique({ where: { id: c.designSystemId } }) : null;
  const chat = await db.carouselChatMessage.findMany({ where: { carouselId }, orderBy: { createdAt: 'asc' }, take: 300 });
  const shapeVersion = (v: any) => { const g = v.imageGenerationId ? genById.get(v.imageGenerationId) : null; return { id: v.id, version: v.version, copy: v.copy, prompt: v.jsonPrompt, createdBy: v.createdBy, note: v.note, createdAt: v.createdAt, generation: g ? { id: g.id, status: g.status, error: g.error, provider: g.provider, model: g.model, imageUrl: g.status === 'done' ? assetUrl(g.localPath) : null } : null }; };
  const slides = c.slides.map((s: any) => {
    const vs = versions.filter((v: any) => v.slideId === s.id).map(shapeVersion);
    const current = vs.find((v: any) => v.id === s.currentVersionId) || null;
    return { id: s.id, position: s.position, headline: s.headline, body: s.body, beat: s.beat, layoutNotes: s.layoutNotes, mode: s.mode, locked: s.locked, status: s.status, currentVersionId: s.currentVersionId, imageUrl: current?.generation?.imageUrl || null, generating: vs.some((v: any) => v.generation && ['queued', 'running'].includes(v.generation.status)), versions: vs };
  });
  return {
    carousel: { id: c.id, title: c.title, archetype: c.archetype, caption: c.caption, aspect: c.aspect || DEFAULT_ASPECT, status: c.status, piece: c.piece },
    design: design ? { id: design.id, brief: (design.spec as any)?.brief ?? DEFAULT_BRIEF, version: design.version, soulId: (design.spec as any)?.soulId || '' } : { id: null, brief: DEFAULT_BRIEF, version: 0, soulId: '' },
    slides, modes: MODES,
    chat: chat.map((m: any) => ({ id: m.id, role: m.role, content: m.content, proposals: m.toolCalls?.proposals || null, createdAt: m.createdAt })),
  };
}

async function normalizePositions(carouselId: string) {
  const db: any = getPrisma();
  const slides = await db.slide.findMany({ where: { carouselId }, orderBy: [{ position: 'asc' }, { id: 'asc' }] });
  for (let i = 0; i < slides.length; i++) if (slides[i].position !== i + 1) await db.slide.update({ where: { id: slides[i].id }, data: { position: i + 1 } });
  return db.slide.findMany({ where: { carouselId }, orderBy: { position: 'asc' } });
}

export async function addSlide(carouselId: string, data: { headline?: string; body?: string; beat?: string } = {}) {
  const db: any = getPrisma();
  const slides = await normalizePositions(carouselId);
  return db.slide.create({ data: { carouselId, position: slides.length + 1, headline: data.headline || '', body: data.body || '', beat: data.beat || null, status: 'draft', mode: 'typography' } });
}

export async function moveSlide(slideId: string, dir: -1 | 1) {
  const db: any = getPrisma();
  const s = await db.slide.findUnique({ where: { id: slideId } });
  if (!s) throw new Error('Slide not found');
  const slides = await normalizePositions(s.carouselId);
  const i = slides.findIndex((x: any) => x.id === slideId), j = i + dir;
  if (i < 0 || j < 0 || j >= slides.length) return;
  await db.slide.update({ where: { id: slides[i].id }, data: { position: slides[j].position } });
  await db.slide.update({ where: { id: slides[j].id }, data: { position: slides[i].position } });
}

export async function startGeneration(slideId: string, opts: { prompt?: string; mode?: string; aspect?: string; quality?: string; resolution?: string; referenceRels?: string[]; soulId?: string; createdBy?: 'user' | 'agent'; note?: string }) {
  const db: any = getPrisma();
  const slide = await db.slide.findUnique({ where: { id: slideId } });
  if (!slide) throw new Error('Slide not found');
  const carousel = await db.carousel.findUnique({ where: { id: slide.carouselId } });
  const slides = await normalizePositions(slide.carouselId);
  const index = Math.max(0, slides.findIndex((s: any) => s.id === slideId));
  const design = await ensureDesign(slide.carouselId);
  const brief = (design.spec as any)?.brief || DEFAULT_BRIEF;
  const aspect = opts.aspect || carousel.aspect || DEFAULT_ASPECT;
  const mode = modeById(opts.mode || slide.mode || undefined);
  const soulId = opts.soulId || (design.spec as any)?.soulId || undefined;
  if (mode.needsSoul && !soulId) throw new Error('This mode needs your Soul ID. Add it in the Design tab.');
  const refRels = (opts.referenceRels || []).filter((r) => resolveAsset(r));
  const prompt = (opts.prompt && opts.prompt.trim()) || buildSlidePrompt(slide, index, slides.length, brief, aspect, refRels.length > 0);
  const params: Record<string, string> = {};
  if (mode.gptParams) { params.quality = opts.quality || 'medium'; params.resolution = opts.resolution || '1k'; }
  const last = await db.slideVersion.findFirst({ where: { slideId }, orderBy: { version: 'desc' } });
  const gen = await db.imageGeneration.create({ data: { provider: mode.provider, model: mode.model, prompt, params: { aspect, soulId: soulId || null, ...params }, referenceAssetIds: refRels, status: 'queued' } });
  const sv = await db.slideVersion.create({ data: { slideId, version: (last?.version || 0) + 1, copy: { headline: slide.headline, body: slide.body }, jsonPrompt: { prompt, mode: mode.id, model: mode.model, aspect, quality: params.quality || null, resolution: params.resolution || null, references: refRels, soulId: soulId || null }, imageGenerationId: gen.id, textMode: 'model', createdBy: opts.createdBy || 'user', note: opts.note || null } });
  await db.slide.update({ where: { id: slideId }, data: { mode: mode.id, status: 'generating' } });

  // Fire and forget: the studio polls the bundle. The job keeps running in this Node process.
  void limited(async () => {
    try {
      await generateImage(mode.provider, { existingGenerationId: gen.id, prompt, model: mode.model, aspect, carouselId: slide.carouselId, label: `slide-${index + 1}-v${sv.version}`, referencePaths: refRels.map((r) => path.resolve(storageRoot(), r)), soulId, params });
      await db.slide.update({ where: { id: slideId }, data: { currentVersionId: sv.id, status: 'generated' } });
    } catch (error) {
      await db.slide.update({ where: { id: slideId }, data: { status: 'failed' } }).catch(() => {});
      console.error('studio generation failed', slideId, String(error).slice(0, 300));
    }
  });
  return { versionId: sv.id, generationId: gen.id, version: sv.version };
}

export async function restoreVersion(versionId: string) {
  const db: any = getPrisma();
  const v = await db.slideVersion.findUnique({ where: { id: versionId } });
  if (!v) throw new Error('Version not found');
  const copy: any = v.copy || {};
  await db.slide.update({ where: { id: v.slideId }, data: { currentVersionId: v.id, headline: copy.headline ?? undefined, body: copy.body ?? undefined, status: 'generated' } });
  return v;
}

// ---- seeding, templates, library
export async function carouselFromPiece(pieceId: string, origin: string) {
  const db: any = getPrisma();
  const piece = await db.piece.findUnique({ where: { id: pieceId } });
  if (!piece) throw new Error('Piece not found');
  let c = await db.carousel.findFirst({ where: { pieceId }, orderBy: { createdAt: 'desc' } });
  let seeded = false, seedError: string | null = null;
  if (!c) c = await db.carousel.create({ data: { pieceId, title: piece.title || 'New carousel', archetype: 'System', aspect: DEFAULT_ASPECT, status: 'studio' } });
  await ensureDesign(c.id);
  const count = await db.slide.count({ where: { carouselId: c.id } });
  if (!count) {
    try {
      const r = await fetch(`${origin}/api/agents/carousel-writer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ carouselId: c.id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `writer returned ${r.status}`);
      seeded = true;
    } catch (e) { seedError = String(e).slice(0, 300); }
  }
  return { carouselId: c.id, seeded, seedError };
}

export async function listTemplates() {
  const db: any = getPrisma();
  const rows = await db.carouselMemory.findMany({ where: { kind: 'template', active: true }, orderBy: { createdAt: 'desc' } });
  return rows.map((r: any) => { try { return { id: r.id, createdAt: r.createdAt, ...JSON.parse(r.content) }; } catch { return null; } }).filter(Boolean);
}

export async function saveTemplate(carouselId: string, name: string) {
  const db: any = getPrisma();
  const b = await getBundle(carouselId);
  if (!b) throw new Error('Carousel not found');
  const body = { name: name || b.carousel.title || 'Template', archetype: b.carousel.archetype, aspect: b.carousel.aspect, brief: b.design.brief, slides: b.slides.map((s: any) => ({ headline: s.headline, body: s.body, beat: s.beat, layoutNotes: s.layoutNotes, mode: s.mode })) };
  return db.carouselMemory.create({ data: { kind: 'template', content: JSON.stringify(body) } });
}

export async function applyTemplate(templateId: string, title?: string) {
  const db: any = getPrisma();
  const row = await db.carouselMemory.findUnique({ where: { id: templateId } });
  if (!row) throw new Error('Template not found');
  const t = JSON.parse(row.content);
  const c = await db.carousel.create({ data: { title: title || t.name, archetype: t.archetype || 'System', aspect: t.aspect || DEFAULT_ASPECT, status: 'studio' } });
  await ensureDesign(c.id, t.brief);
  for (const s of t.slides || []) await addSlide(c.id, s).then((created: any) => db.slide.update({ where: { id: created.id }, data: { layoutNotes: s.layoutNotes || null, mode: s.mode || 'typography' } }));
  return c;
}

export async function library() {
  const db: any = getPrisma();
  const rows = await db.carousel.findMany({ orderBy: { createdAt: 'desc' }, take: 60, include: { slides: { orderBy: { position: 'asc' } }, piece: { select: { title: true } } } });
  const out = [];
  for (const c of rows) {
    const first = c.slides[0];
    let cover: string | null = null;
    if (first?.currentVersionId) {
      const v = await db.slideVersion.findUnique({ where: { id: first.currentVersionId } });
      const g = v?.imageGenerationId ? await db.imageGeneration.findUnique({ where: { id: v.imageGenerationId } }) : null;
      cover = g?.status === 'done' ? assetUrl(g.localPath) : null;
    }
    out.push({ id: c.id, title: c.title, archetype: c.archetype, slides: c.slides.length, cover, headline: first?.headline || null, pieceTitle: c.piece?.title || null, createdAt: c.createdAt });
  }
  return out;
}
