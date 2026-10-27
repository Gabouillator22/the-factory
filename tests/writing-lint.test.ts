import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { lintScript } from '../lib/writing/lint';

const pack = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'db/writing/voice-samples.json'), 'utf8'));
for (const sample of pack.samples) {
  const result = lintScript({ script: sample.script, hook: sample.hook, ctaKeyword: sample.cta_keyword, inputText: sample.script, wordRange: [1, 1000], samples: [] });
  assert.equal(result.errors.length, 0, `${sample.id}: ${JSON.stringify(result.errors)}`);
}
const bad = fs.readFileSync(path.join(process.cwd(), 'db/writing/fixtures/bad-script.txt'), 'utf8');
const result = lintScript({ script: bad, ctaKeyword: 'MAP', inputText: '', wordRange: [200, 330] });
for (const code of ['banned_phrase', 'cta_shape', 'word_count']) assert(result.errors.some((item) => item.code === code), `missing ${code}`);
// hook_echoed: the body must not quote a specific hook's wording — construct a body that parrots one.
const echoed = lintScript({ script: 'This is how you turn messy workflows into one clean system.\n\nHere is the body.\n\nComment "MAP" and I\'ll send you the exact template.', hooks: ['This is how you turn messy workflows into one clean system.'], ctaKeyword: 'MAP', wordRange: [1, 1000] });
assert(echoed.warnings.some((item) => item.code === 'hook_echoed'), 'missing hook_echoed');

// Regression: Gabriel's 3 rejected hooks must each be caught (abstract-metaphor nouns, invented number,
// or the critic-level grammaticality failure the deterministic linter cannot see on its own).
const NEGATIVE_HOOKS = [
  'Your onboarding chaos is just an undocumented process, and one clear checklist stops the delays that make your business look messy.',
  'This is how to turn your messy client onboarding into a consistency machine that stops repeated questions and missed files.',
  "In the next 60 seconds, I'm going to show you how to see the exact step that makes your client onboarding feel messy every single time.",
];
const negResults = NEGATIVE_HOOKS.map((h) => lintScript({ script: h, wordRange: [1, 999], format: 'hook' }));
assert(negResults[0].warnings.some((w) => w.code === 'abstract_metaphor'), 'negative hook 1 should flag abstract_metaphor ("onboarding chaos")');
assert(negResults[1].warnings.some((w) => w.code === 'abstract_metaphor'), 'negative hook 2 should flag abstract_metaphor ("consistency machine")');
assert(negResults[2].errors.some((w) => w.code === 'unsourced_number'), 'negative hook 3 should flag the invented "60 seconds" (hard error for hooks)');
console.log(`Writing lint tests passed: ${pack.samples.length} voice samples + bad fixture`);
