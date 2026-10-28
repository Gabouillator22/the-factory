export const carouselStages = ['intake', 'strategy', 'copy', 'visuals', 'prompts', 'generation', 'qa', 'export'] as const;
export type CarouselStage = typeof carouselStages[number];
export type CarouselMode = 'gated-production' | 'autopilot-draft';

export const approvalKeys = ['strategy', 'copy', 'visuals', 'qa'] as const;
export type ApprovalKey = typeof approvalKeys[number];

export const initialCarouselState = (mode: CarouselMode = 'gated-production', slideCount = 7) => ({
  mode,
  module: 'carousel-generation-os',
  stage: 'intake' as CarouselStage,
  status: 'draft',
  next_action: 'complete brief.md',
  approvals: { strategy: false, copy: false, visuals: false, qa: false },
  slide_count: slideCount,
  approved_files: [],
});

export type PromptSlide = { slide_number: number; slide_role: 'hook' | 'context' | 'build' | 'tension' | 'payoff' | 'cta'; headline: string; body_copy: string; visual_system: string; reference_style_teardown: string; negative_space_location: string; typography_instructions: string; camera_settings: { lens: string; framing: string; aspect_ratio: string }; lighting: string; materials: string[]; environment: string; composition: string; quality_include: string[]; quality_avoid: string[]; failure_modes: string[] };
export function validatePromptSet(value: unknown): { ok: true; data: PromptSlide[] } | { ok: false; errors: string[] } { if (!Array.isArray(value) || value.length < 1 || value.length > 10) return { ok: false, errors: ['prompt set must contain 1 to 10 slides'] }; const errors: string[] = []; const required = ['slide_number', 'slide_role', 'headline', 'body_copy', 'visual_system', 'reference_style_teardown', 'negative_space_location', 'typography_instructions', 'camera_settings', 'lighting', 'materials', 'environment', 'composition', 'quality_include', 'quality_avoid', 'failure_modes']; value.forEach((item, index) => { const slide = item as any; if (!slide || typeof slide !== 'object') { errors.push(`slide ${index + 1} is not an object`); return; } required.forEach((key) => { if (!(key in slide)) errors.push(`slide ${index + 1} missing ${key}`); }); if (typeof slide.slide_number !== 'number' || slide.slide_number !== index + 1) errors.push(`slide ${index + 1} has an invalid slide_number`); if (!['hook', 'context', 'build', 'tension', 'payoff', 'cta'].includes(slide.slide_role)) errors.push(`slide ${index + 1} has an invalid slide_role`); if (!slide.camera_settings || typeof slide.camera_settings.lens !== 'string' || typeof slide.camera_settings.framing !== 'string' || typeof slide.camera_settings.aspect_ratio !== 'string') errors.push(`slide ${index + 1} has invalid camera_settings`); ['materials', 'quality_include', 'quality_avoid', 'failure_modes'].forEach((key) => { if (!Array.isArray(slide[key])) errors.push(`slide ${index + 1} ${key} must be an array`); }); }); return errors.length ? { ok: false, errors } : { ok: true, data: value as PromptSlide[] }; }

const nextStage: Record<CarouselStage, CarouselStage> = {
  intake: 'strategy', strategy: 'copy', copy: 'visuals', visuals: 'prompts',
  prompts: 'generation', generation: 'qa', qa: 'export', export: 'export',
};
const approvalFor: Partial<Record<CarouselStage, ApprovalKey>> = { strategy: 'strategy', copy: 'copy', visuals: 'visuals', qa: 'qa' };

export function advanceState(state: any, approve = false) {
  const current = (state.stage || 'intake') as CarouselStage;
  const mode = (state.mode || 'gated-production') as CarouselMode;
  const approval = approvalFor[current];
  if (approval && mode === 'gated-production' && !approve && !state.approvals?.[approval]) {
    return { ...state, status: 'waiting_approval', next_action: `approve ${current}`, approvals: { ...state.approvals, [approval]: false } };
  }
  const approvals = { ...state.approvals };
  if (approval) approvals[approval] = true;
  const stage = nextStage[current];
  const finished = stage === 'export' && current === 'export';
  return { ...state, stage, status: finished ? 'complete' : 'running', next_action: finished ? 'download export' : `run ${stage}`, approvals };
}

export function compareSlideText(intended: { headline?: string; body_copy?: string }, observed: string) {
  const expected = [intended.headline, intended.body_copy].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const actual = observed.replace(/\s+/g, ' ').trim().toLowerCase();
  const normalize = (value: string) => value.replace(/[“”‘’]/g, "'").replace(/[—–-]/g, ' ').replace(/[^a-z0-9# ]/g, '');
  const expectedNorm = normalize(expected);
  const actualNorm = normalize(actual);
  return { matches: Boolean(expectedNorm) && actualNorm.includes(expectedNorm), expected, observed: actual, failure: Boolean(expectedNorm) && !actualNorm.includes(expectedNorm) ? 'text_mismatch' : null };
}
