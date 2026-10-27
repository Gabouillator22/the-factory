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
const result = lintScript({ script: bad, hook: 'A locked hook that is not here', ctaKeyword: 'MAP', inputText: '', wordRange: [200, 330] });
for (const code of ['banned_phrase', 'hook_not_verbatim', 'cta_shape', 'word_count']) assert(result.errors.some((item) => item.code === code), `missing ${code}`);
console.log(`Writing lint tests passed: ${pack.samples.length} voice samples + bad fixture`);
