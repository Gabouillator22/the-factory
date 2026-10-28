import assert from 'node:assert/strict';
import { advanceState, compareSlideText, initialCarouselState, validatePromptSet } from '../lib/carousel/studio';

const state = initialCarouselState('gated-production', 10);
const waiting = advanceState(state);
assert.equal(waiting.status, 'running');
assert.equal(waiting.stage, 'strategy');
const approved = advanceState({ ...waiting, approvals: { ...waiting.approvals, strategy: true } }, true);
assert.equal(approved.stage, 'copy');
assert.equal(approved.next_action, 'run copy');

const prompt = { slide_number: 1, slide_role: 'hook' as const, headline: 'exact words', body_copy: 'keep this legible', visual_system: 'paper', reference_style_teardown: 'style only', negative_space_location: 'top', typography_instructions: 'exact text', camera_settings: { lens: '50mm', framing: 'poster', aspect_ratio: '4:5' }, lighting: 'soft', materials: ['paper'], environment: 'studio', composition: 'single subject', quality_include: ['legibility'], quality_avoid: ['garbled text'], failure_modes: ['substitution'] };
assert.equal(validatePromptSet([prompt]).ok, true);
assert.equal(validatePromptSet(Array.from({ length: 11 }, () => prompt)).ok, false);
assert.equal(compareSlideText({ headline: 'exact words', body_copy: 'keep this legible' }, 'exact words keep this legible').matches, true);
assert.equal(compareSlideText({ headline: 'exact words', body_copy: 'keep this legible' }, 'B885 #8B.000').failure, 'text_mismatch');
console.log('Carousel studio tests passed: gates + prompt cap + text mismatch');
