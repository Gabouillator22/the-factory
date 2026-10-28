import { getPrisma } from '../prisma';
import { runClaude } from '../anthropic';
import { lintScript, LintResult } from './lint';
import { buildWriterSystemPrompt, buildEditorSystemPrompt, getVoiceSamples } from './prompt';
import { fixBanned, stripHookAndCta } from './fix';
import { transitionPiece } from '../piece-transitions';
import { fillHookTemplate } from './hooks';
import { reviewScript, ReviewResult } from './review';

const writerSchema = { type: 'object', additionalProperties: false, properties: { body: { type: 'string' }, cta_keyword: { type: 'string' }, cta_promise: { type: 'string' }, beats: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, text: { type: 'string' } }, required: ['name', 'text'] } }, flags: { type: 'array', items: { type: 'string' } } }, required: ['body', 'cta_keyword', 'cta_promise', 'beats', 'flags'] };
const frameSchema = { type: 'object', additionalProperties: false, properties: { body: { type: 'string' }, cta_keyword: { type: 'string' }, cta_promise: { type: 'string' } }, required: ['body', 'cta_keyword', 'cta_promise'] };
const editorSchema = { type: 'object', additionalProperties: false, properties: { body: { type: 'string' }, changes: { type: 'string' } }, required: ['body', 'changes'] };
const parse = (text: string): any => { const clean = text.replace(/```json|```/g, '').trim(); try { return JSON.parse(clean); } catch { const match = clean.match(/\{[\s\S]*\}/); return match ? JSON.parse(match[0]) : {}; } };
const isTemplate = (text: string, flag?: boolean) => Boolean(flag || /(…|\.\.\.)\s*$|\bbut\s*$/i.test(text.trim()) || /\[[^\]]*\]|\(insert|\([^)]{1,40}\)|\bX\b|#/.test(text));
const json = (value: unknown) => JSON.stringify(value ?? null);
const GENERIC_KEYWORDS = new Set(['COMMENT', 'DM', 'FOLLOW', 'LINK', 'INFO', 'SAVE', 'REPLY']);
function sourceMaterial(piece: any) {
  const src = piece.sourceScraped || piece.idea?.sourceScraped;
  const parts = [piece.idea?.rawText, src?.summary, src?.reusableAngle, src?.transcript?.text, src?.transcript?.summary].map((x) => String(x || '').trim()).filter(Boolean);
  return parts.filter((part, i) => parts.findIndex((other) => other.includes(part.slice(0, 80))) === i).join('\n\n').slice(0, 5000);
}
const buildCta = (keyword: string, promise: string) => `Comment "${keyword}" and I'll send you the exact ${promise.replace(/^(the|a|an)\s+/i, '').replace(/^exact\s+/i, '').replace(/[.\s]+$/, '')}.`;

type HookOption = { hookId: string; text: string; isTemplate: boolean; pattern?: string; score?: number; note?: string };

async function resolveHooks(db: any, piece: any, explicitHookIds: string[] | undefined, context: any): Promise<{ options: HookOption[]; calls: string[] }> {
  const calls: string[] = [];
  let ordered: any[];
  if (explicitHookIds?.length) {
    const found = await db.hook.findMany({ where: { id: { in: explicitHookIds } } });
    ordered = explicitHookIds.map((id) => found.find((h: any) => h.id === id)).filter(Boolean);
  } else {
    const rows: Array<{ hook_id: string }> = await db.$queryRaw`SELECT hook_id FROM piece_hooks WHERE piece_id = ${piece.id} ORDER BY position`;
    if (rows.length) ordered = await db.hook.findMany({ where: { id: { in: rows.map((r) => r.hook_id) } } }).then((found: any[]) => rows.map((r) => found.find((h) => h.id === r.hook_id)).filter(Boolean));
    else ordered = piece.hook ? [piece.hook] : [];
  }
  if (!ordered.length) {
    const libraryHooks = await db.hook.findMany({ where: { isTemplate: false }, select: { text: true }, take: 8 });
    const generated = await runClaude({ model: 'sonnet', agentName: 'hook-engine', trigger: 'writing-pipeline:auto-hook', inputRef: { pieceId: piece.id }, system: readPrompt('agents/hook-engine.md'), prompt: `PIECE: ${json(context)}\nLIBRARY_HOOKS: ${json(libraryHooks)}`, temperature: .8, maxTokens: 1400 });
    calls.push(generated.runId);
    const candidates = parse(generated.text);
    const best = (Array.isArray(candidates) ? candidates : candidates.hooks || candidates.ideas || []).filter((item: any) => typeof item?.text === 'string').sort((a: any, b: any) => Number(b.score || 0) - Number(a.score || 0))[0];
    if (!best?.text) throw new Error('The hook engine returned no usable hook');
    const created = await db.hook.create({ data: { text: best.text.trim(), type: best.pattern || 'Authority', source: 'hook-engine', tags: ['generated'], placeholders: [], isTemplate: false } });
    ordered = [created];
  }
  ordered = ordered.slice(0, 3);
  const options: HookOption[] = await Promise.all(ordered.map(async (hook: any, index: number) => {
    const filled = await fillHookTemplate({ id: hook.id, text: hook.text, isTemplate: isTemplate(hook.text, hook.isTemplate) }, context, 'writing-pipeline', index);
    calls.push(...filled.calls);
    return { hookId: filled.hookId, text: filled.text, isTemplate: filled.isTemplate, pattern: filled.pattern, score: filled.score, note: filled.note };
  }));
  return { options, calls };
}

export type WritingPipelineInput = { pieceId: string; structureLibId?: string; hookIds?: string[]; ctaId?: string; agentName?: string; modelId?: string; dryRun?: boolean; outputMode?: 'script' | 'frame' };
export async function runWritingPipeline(input: WritingPipelineInput) {
  const db: any = getPrisma();
  const piece: any = await db.piece.findUnique({ where: { id: input.pieceId }, include: { hook: true, cta: { include: { resource: true } }, structure: true, notes: { orderBy: { createdAt: 'desc' }, take: 12 }, idea: { include: { sourceScraped: { include: { transcript: true } } } }, sourceScraped: { include: { transcript: true } }, scripts: { orderBy: { version: 'desc' }, take: 1 } } });
  if (!piece) throw new Error('Piece not found');
  const cta: any = input.ctaId ? await db.cta.findUnique({ where: { id: input.ctaId }, include: { resource: true } }) : piece.cta;
  let structure: any = input.structureLibId ? await db.scriptStructureLib.findUnique({ where: { id: input.structureLibId } }) : piece.structure;
  if (!structure) {
    const title = String(piece.title || '').toLowerCase(); const notes = String(piece.notesText || piece.idea?.rawText || '').toLowerCase();
    const toolTopic = /\b(claude|codex|gpt|chatgpt|ai|ai agent|automat\w*|tool|notion|make|n8n|workflow|system|hermes|cursor|skill|prompt|mcp|artifact)\b/.test(title) || /\b(claude|codex|gpt|automat\w*|workflow|system)\b/.test(notes.slice(0, 500));
    const preferred = piece.format?.startsWith('carousel') || piece.format === 'x_thread' ? ['ss_gl_numbered_steps'] : toolTopic ? ['ss_gl_problem_fix_rehook', 'ss_gl_reframe_steps'] : ['ss_gl_reframe_steps', 'ss_gl_numbered_steps'];
    structure = await db.scriptStructureLib.findFirst({ where: { id: { in: preferred }, active: true }, orderBy: { usesCount: 'asc' } });
  }
  const agentName = input.agentName || defaultAgent(piece.platform?.[0], piece.format);
  const override: any = await db.setting.findUnique({ where: { key: `agent_prompt_${agentName}` } });
  const seconds = Number(piece.durationSec || 75); const wordRange: [number, number] = [Math.round(seconds * 3.2), Math.round(seconds * 4.6)]; const targetWords = Math.round((wordRange[0] + wordRange[1]) / 2);
  const rawTakes = (piece.notes || []).filter((note: any) => note.type === 'idea').map((note: any) => note.body).filter(Boolean).reverse().join('\n\n');
  const context = { title: piece.title || '', angle: piece.angle || piece.idea?.angle || piece.idea?.coreBelief || '', who: piece.who || piece.idea?.who || '', pain: piece.pain || piece.idea?.pain || '', why: piece.why || piece.idea?.why || '', resolution: piece.resolution || '', notes: [piece.notesText, rawTakes].filter(Boolean).join('\n\n').slice(0, 8000), deliveryMode: piece.deliveryMode || 'talking_through', platform: piece.platform, format: piece.format, sourceMaterial: sourceMaterial(piece) };
  const { options: hookOptions, calls: hookCalls } = await resolveHooks(db, piece, input.hookIds, context);
  const hookTexts = hookOptions.map((h) => h.text);
  const frameworkText = structure ? `${structure.name} (${structure.spec?.use_when || ''})\n${frameworkBeats(structure)}` : '';
  const ctaKeyword = cta?.keyword && !GENERIC_KEYWORDS.has(String(cta.keyword).toUpperCase()) ? String(cta.keyword).toUpperCase() : ''; const ctaPromise = cta?.promise || '';
  const learningsRow: any = await db.setting.findUnique({ where: { key: 'learnings_current' } });
  const tags = new Set([...(piece.platform || []), piece.format === 'short' ? 'reel' : piece.format, piece.format === 'short' ? 'short' : '', piece.format === 'x_thread' ? 'thread' : '', piece.format === 'tweet' ? 'tweet' : ''].map((x: string) => String(x).toLowerCase()).filter(Boolean));
  const learnings = (Array.isArray(learningsRow?.value?.patterns) ? learningsRow.value.patterns : []).filter((p: any) => Number(p.confidence) >= 0.6 && (!p.applies_to?.length || p.applies_to.some((t: string) => tags.has(String(t).toLowerCase())))).slice(0, 4).map((p: any) => `- ${p.observation}`).join('\n');
  const outputMode: 'script' | 'frame' = input.outputMode === 'frame' ? 'frame' : 'script';
  const system = buildWriterSystemPrompt(agentName, structure?.id, typeof override?.value === 'string' ? override.value : undefined, outputMode);
  const hooksBlock = hookTexts.map((h, i) => `${i + 1}. ${h}`).join('\n');
  const deliveryInstructions: Record<string, string> = { talking_through: 'Use a conversational, thinking-out-loud cadence. Keep natural turns and concrete observations; do not manufacture hesitation or personal anecdotes.', build_diary: 'Use a process-documentary structure: what was being built, a real decision or obstacle from the supplied material, what changed, and what remains uncertain. Do not invent a build event.', walkthrough: 'Explain by showing a sequence of practical steps and the reason for each. Sound like someone guiding a person beside them, not reading a manual.', story_retrospective: 'Use a documentary arc grounded only in supplied events: context, tension, decision, consequence, reflection. If events or outcomes are missing, do not fill them in.', structured_teaching: 'Make the teaching clear and organized, but keep it spoken and concrete. Explain the idea through an example or demonstration present in the source material.' };
  const user = `IDEA: ${context.title}\nDELIVERY MODE: ${context.deliveryMode}\nMODE DIRECTION: ${deliveryInstructions[context.deliveryMode] || deliveryInstructions.talking_through}\nANGLE: ${context.angle}\nWHO: ${context.who}\nPAIN: ${context.pain}\nWHY: ${context.why}\nRESOLUTION (the one thing the viewer walks away with — the script must actually deliver this, see RESOLUTION rules): ${context.resolution || '(none given: infer one concrete, nameable takeaway from ANGLE and state it as the TAKEAWAY beat)'}\nNOTES AND RAW TAKES (primary source for Gabriel’s own observations and voice; preserve specific details without inventing): ${context.notes}\n\nHOOKS (${hookTexts.length} already written; your body must work after ANY one of them, see HOOKS rules):\n${hooksBlock}\n\nFRAMEWORK:\n${frameworkText}\n\nCTA_KEYWORD: ${ctaKeyword || "(none given: choose ONE word from this script's own vocabulary, a concrete noun, never COMMENT or DM)"}\nCTA_PROMISE: ${ctaPromise || '(none given: name the savable thing this script teaches, e.g. checklist, template, setup, prompt)'}\nLENGTH_SECONDS: ${seconds}\nWORD_RANGE: ${wordRange.join('-')}\n\nLEARNINGS (what performed for Gabriel, apply silently when it fits):\n${learnings || '(none yet)'}\n\nSOURCE MATERIAL (raw notes or a competitor post. Use it ONLY to understand the substance of the idea. Never copy its sentences. Never present its personal stories or results as Gabriel's own):\n${context.sourceMaterial || '(none)'}`;
  const previousDraft = String(piece.scripts[0]?.body || '').replace(/\n\n[^\n]*\"[^\n]*\"[^\n]*$/, '').slice(0, 5000);
  const regenerationDirection = previousDraft
    ? `\n\nREGENERATION: This replaces an existing draft. Write a genuinely fresh version with a different opening logic, beat order, and phrasing. Do not lightly edit or reproduce the previous draft. Keep only facts supported by the current source material.\nPREVIOUS DRAFT (for contrast only; do not copy):\n${previousDraft}`
    : '';
  const writer = await runClaude({ model: 'sonnet', agentName, modelId: input.modelId, trigger: 'writing-pipeline', inputRef: { pieceId: piece.id, hookIds: hookOptions.map((h) => h.hookId), frameworkId: structure?.id, ctaId: cta?.id, wordRange, outputMode }, prompt: `${user}${regenerationDirection}`, system, jsonSchema: outputMode === 'frame' ? frameSchema : writerSchema, temperature: .75, maxTokens: 3000 });
  const parsed = parse(writer.text); let body = stripHookAndCta(fixBanned(String(parsed.body || '')), hookTexts).trim(); const kw = (ctaKeyword || String(parsed.cta_keyword || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'GUIDE'); const promise = String(ctaPromise || parsed.cta_promise || 'checklist for this').trim(); let ctaText = buildCta(GENERIC_KEYWORDS.has(kw) ? 'GUIDE' : kw, promise); if (!body) throw new Error('The writing agent returned no body');
  // Frame mode is bullet-point talking notes, not a script to read verbatim — the lint/editor/review
  // loop below is built entirely around spoken prose (word-for-word phrasing, sentence rhythm, hook
  // continuity as literal text) and would reject or mangle legitimate fragment-style cues. Skip
  // straight to save.
  if (outputMode === 'frame') {
    const scriptBody = `${body}\n\n${ctaText}`;
    const result: any = { body: scriptBody, hookOptions, cta: ctaText, flags: [], lint: null, review: null, calls: hookCalls.length + 1, runIds: [...hookCalls, writer.runId], agentName, modelName: writer.modelName, outputMode };
    if (input.dryRun) return result;
    const version = (piece.scripts[0]?.version || 0) + 1;
    const script = await db.script.create({ data: { pieceId: piece.id, structureLibId: structure?.id, body: scriptBody, beats: [], wordCount: body.split(/\s+/).filter(Boolean).length, estDurationS: null, hookType: hookOptions[0]?.isTemplate ? 'filled' : null, flags: [], hookOptionsJson: hookOptions, outputMode, version } });
    const candidatesJson = hookOptions.map((h) => ({ hookId: h.hookId, text: h.text, isTemplate: h.isTemplate, pattern: h.pattern || '', score: h.score ?? null, note: h.note || '' }));
    await db.piece.update({ where: { id: piece.id }, data: { hookId: hookOptions[0]?.hookId || null, hookText: hookOptions[0]?.text || null, hookCandidatesJson: candidatesJson, ctaId: cta?.id || null, ctaText: ctaText || cta?.text || cta?.name || null, structureId: structure?.id || null } });
    if (piece.status === 'idea') { await transitionPiece(piece.id, 'writing', 'agent', 'Writing pipeline generated a talking frame'); }
    return { ...result, script };
  }
  const samples = getVoiceSamples(structure?.id).map((sample) => sample.script);
  const lint = () => lintScript({ script: `${body}\n\n${ctaText}`, hooks: hookTexts, ctaKeyword: ctaText.match(/"([^"]+)"/)?.[1] || ctaKeyword, inputText: `${context.title} ${context.angle} ${context.who} ${context.pain} ${promise}`, wordRange, samples: [...samples, ...(context.sourceMaterial ? [context.sourceMaterial] : [])] });
  let lintResult: LintResult = lint(); const soft = new Set(['word_count_soft','fragment_chain','slogan_close','unsourced_number','unsourced_duration','antithesis','copied_from_sample','rhythm_staccato','ing_tail','rhythm_flat','imagine_opener','icp_outcome','hook_echoed','abstract_metaphor','rule_of_three','recap_list','uniform_sentence_length']);
  let editorCalls = 0; const needsEdit = () => lintResult.errors.length > 0 || lintResult.warnings.some((warning) => soft.has(warning.code));
  for (let pass = 1; pass <= 2 && needsEdit(); pass++) {
    const editor = await runClaude({ model: 'sonnet', agentName: 'editor', trigger: 'writing-pipeline', inputRef: { pieceId: piece.id, lint: lintResult, pass }, prompt: `BODY:\n${body}\n\nLINT_FINDINGS:\n${[...lintResult.errors, ...lintResult.warnings].map((item) => `- ${item.code}: ${item.message}`).join('\n')}\n\nINPUT_FACTS: ${json(context)}\nWORD_RANGE: ${wordRange.join('-')}\nWORDS_TO_ADD: ${Math.max(0, Math.round((wordRange[0] + wordRange[1]) / 2) - lintResult.stats.words)}\nCURRENT_WORDS: ${lintResult.stats.words}\n\nVOICE_SAMPLES:\n${samples.slice(0, 2).join('\n\n')}`, system: buildEditorSystemPrompt(agentName, structure?.id), jsonSchema: editorSchema, temperature: .4, maxTokens: 3000 }); editorCalls++;
    body = stripHookAndCta(fixBanned(String(parse(editor.text).body || body)), hookTexts).trim(); lintResult = lint();
  }
  // Second agent, always runs (not conditional on lint being clean): reads the finished script cold
  // against the full rule set and reports violations lint can't see (resolution actually delivered,
  // framework beats doing their real job, a sentence no human would say). Up to 1 reviewer-triggered
  // rewrite round to bound cost; ships with any remaining violations listed rather than looping forever.
  let reviewResult: ReviewResult = await reviewScript({ script: `${body}\n\n${ctaText}`, hooks: hookTexts, angle: context.angle, who: context.who, pain: context.pain, why: context.why, resolution: context.resolution, framework: frameworkText, deterministicFlags: [...lintResult.errors, ...lintResult.warnings].map((f) => f.code) });
  let reviewCalls = 1;
  if (!reviewResult.approved) {
    const blocking = reviewResult.violations.filter((v) => v.severity === 'blocking');
    const editor = await runClaude({ model: 'sonnet', agentName: 'editor', trigger: 'writing-pipeline:review-fix', inputRef: { pieceId: piece.id, violations: blocking }, prompt: `BODY:\n${body}\n\nLINT_FINDINGS:\n${blocking.map((v) => `- review_${v.rule}: "${v.quote}" — ${v.why} Fix: ${v.fix_direction}`).join('\n')}\n\nINPUT_FACTS: ${json(context)}\nWORD_RANGE: ${wordRange.join('-')}\nWORDS_TO_ADD: ${Math.max(0, Math.round((wordRange[0] + wordRange[1]) / 2) - lintResult.stats.words)}\nCURRENT_WORDS: ${lintResult.stats.words}\n\nVOICE_SAMPLES:\n${samples.slice(0, 2).join('\n\n')}`, system: buildEditorSystemPrompt(agentName, structure?.id), jsonSchema: editorSchema, temperature: .4, maxTokens: 3000 });
    editorCalls++;
    body = stripHookAndCta(fixBanned(String(parse(editor.text).body || body)), hookTexts).trim(); lintResult = lint();
    reviewResult = await reviewScript({ script: `${body}\n\n${ctaText}`, hooks: hookTexts, angle: context.angle, who: context.who, pain: context.pain, why: context.why, resolution: context.resolution, framework: frameworkText, deterministicFlags: [...lintResult.errors, ...lintResult.warnings].map((f) => f.code) });
    reviewCalls++;
  }
  const reviewFlags = reviewResult.violations.filter((v) => v.severity === 'blocking').map((v) => `review_${v.rule}`);
  const scriptBody = `${body}\n\n${ctaText}`; const flags = [...(Array.isArray(parsed.flags) ? parsed.flags.map(String) : []), ...lintResult.errors.map((e) => e.code), ...lintResult.warnings.map((w) => w.code), ...reviewFlags];
  const result: any = { body: scriptBody, hookOptions, cta: ctaText, flags, lint: lintResult, review: reviewResult, calls: hookCalls.length + 1 + editorCalls + reviewCalls, runIds: [...hookCalls, writer.runId, reviewResult.runId], agentName, modelName: writer.modelName };
  if (input.dryRun) return result;
  const version = (piece.scripts[0]?.version || 0) + 1;
  const script = await db.script.create({ data: { pieceId: piece.id, structureLibId: structure?.id, body: scriptBody, beats: parsed.beats || [], wordCount: lintResult.stats.words, estDurationS: Math.round(lintResult.stats.words / 4), hookType: hookOptions[0]?.isTemplate ? 'filled' : null, flags, hookOptionsJson: hookOptions, reviewReport: reviewResult as any, version } });
  // Persist the fresh fill so the UI's 3 hook fields reflect exactly what was used to generate, and keep hookId/hookText (slot 1) for list displays and back-compat.
  const candidatesJson = hookOptions.map((h) => ({ hookId: h.hookId, text: h.text, isTemplate: h.isTemplate, pattern: h.pattern || '', score: h.score ?? null, note: h.note || '' }));
  await db.piece.update({ where: { id: piece.id }, data: { hookId: hookOptions[0]?.hookId || null, hookText: hookOptions[0]?.text || null, hookCandidatesJson: candidatesJson, ctaId: cta?.id || null, ctaText: ctaText || cta?.text || cta?.name || null, structureId: structure?.id || null, lintReport: lintResult as any } });
  if (piece.status === 'idea') { await transitionPiece(piece.id, 'writing', 'agent', 'Writing pipeline generated a draft'); await transitionPiece(piece.id, 'scripted', 'agent', 'Writing pipeline generated a script'); }
  else if (piece.status === 'writing') await transitionPiece(piece.id, 'scripted', 'agent', 'Writing pipeline generated a script');
  return { ...result, script };
}

function defaultAgent(platform?: string, format?: string) { if (format === 'youtube_long' || platform === 'youtube') return 'youtube-long-form-writer'; if (format?.startsWith('carousel')) return 'instagram-carousel-writer'; if (format === 'x_thread') return 'x-thread-writer'; if (format === 'tweet' || platform === 'x') return 'x-post-writer'; if (format === 'linkedin_post' || platform === 'linkedin') return 'linkedin-post-writer'; if (platform === 'tiktok') return 'tiktok-short-writer'; return 'instagram-reel-writer'; }
function readPrompt(file: string) { const fs = require('fs'); const path = require('path'); return fs.readFileSync(path.join(process.cwd(), 'prompts', file), 'utf8'); }
function frameworkBeats(structure: any) { const spec = Array.isArray(structure?.spec) ? structure.spec : []; const raw = spec.length ? spec : String(structure?.beats || '').split('\n').map((name: string) => ({ name, job: '' })); return raw.filter((beat: any) => !/^(hook|cta)/i.test(beat.name || '')).map((beat: any, index: number) => `${index + 1}. ${beat.name} [${beat.words || ''} words]: ${beat.job || ''}${beat.rule ? ` RULE: ${beat.rule}` : ''}`).join('\n'); }
