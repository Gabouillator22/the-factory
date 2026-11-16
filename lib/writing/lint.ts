import fs from 'fs';
import path from 'path';

type VoiceBlacklist = { words?: Array<{ term?: string }>; phrases?: Array<{ text?: string }> };
function loadVoiceBlacklist(): VoiceBlacklist {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'voice/blacklist.json'), 'utf8')) as VoiceBlacklist;
  } catch {
    return {};
  }
}

const voiceBlacklist = loadVoiceBlacklist();
const externalWords = (voiceBlacklist.words || []).map((item) => item.term).filter((term): term is string => Boolean(term));
const externalPhrases = (voiceBlacklist.phrases || []).map((item) => item.text).filter((text): text is string => Boolean(text));
const BANNED_WORDS = [...new Set(['unlock','unleash','elevate','supercharge','leverage','harness','seamless','robust','cutting-edge','revolutionary','game-changer','game-changing','game changer','transformative','delve','dive in','dive deep','realm','landscape','tapestry','empower','foster','streamline','next level','insane','incredible','must-have','vibrant','pivotal','testament','underscore','arguably','groundbreaking','paradigm','effortless','effortlessly','seamlessly','ensuring that','maximizing','optimizing', ...externalWords])];
const BANNED_PHRASES = [...new Set(["in today's fast-paced world",'imagine a world where','the truth is',"let's face it",'at the end of the day','needless to say',"it's worth noting","here's the thing","here's the kicker",'where it gets interesting','more than ever','in many ways','may potentially','essentially limitless','experts say','studies show','research shows',"let's dive","let's fix that",'buckle up','in this video','hey guys','what if i told you', "from what i've seen", 'from what i can tell', 'in my experience', ...externalPhrases])];
const NUM_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|fifty|hundred|thousand';
// "tends to" deliberately excluded: it appears in Gabriel's own real reel ("AI tends to give you
// way more time than a task actually needs") as a confident behavioral claim, not a hedge.
const HEDGES = ['might', 'could potentially', 'in many cases', 'can help', 'may be able to', 'could help', 'is likely to'];
// Decorative abstract-metaphor nouns: flag "<word> <noun>" when the noun turns a real thing into a vague metaphor
// (the exact pattern behind Gabriel's rejected examples: "onboarding chaos", "consistency machine"). Does not ban
// the real-world word before it (onboarding, process, workflow stay fine on their own).
const ABSTRACT_METAPHOR_NOUNS = ['chaos', 'machine', 'engine', 'friction', 'flow', 'clarity', 'alignment', 'momentum', 'ecosystem', 'noise', 'signal', 'bandwidth', 'headspace', 'synergy', 'magic'];
// Vague time idioms used as a fake payoff in a hook ("useful before lunch", "by the end of the day")
// — sound concrete (a time reference) but name no real task, document or number. Caught live: a hook
// self-scored 9/10 by the hook-filler agent despite failing its own specificity rule this exact way.
const VAGUE_TIME_PAYOFFS = ['before lunch', 'by lunchtime', 'before your coffee', 'by the end of the day', 'in an afternoon', 'before you finish your coffee'];
const FIRST_PERSON_CLAIM = /\b(i built|i ran|i used|i tested|i built|i caught|i saved|i set up|i automated|i launched|my client|one of my clients|for a client|a client of mine|my team)\b/i;
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const words = (s: string) => (s.trim().match(/\S+/g) || []).length;
const sentences = (s: string) => s.split(/(?<=[.?!])\s+|\n+/).map((t) => t.trim()).filter(Boolean);

export type LintFinding = { code: string; message: string };
export type LintResult = { errors: LintFinding[]; warnings: LintFinding[]; stats: { words: number; sentences: number; avg_sentence: number; median_sentence: number; max_sentence: number } };
export type LintInput = { script: string; hook?: string; hooks?: string[]; ctaKeyword?: string; proof?: string[]; inputText?: string; wordRange?: [number, number]; format?: string; samples?: string[] };

export function lintScript({ script, hook = '', hooks = [], ctaKeyword = '', proof = [], inputText = '', wordRange = [150, 330], format = 'reel', samples = [] }: LintInput): LintResult {
  const errors: LintFinding[] = [], warnings: LintFinding[] = [];
  const E = (code: string, message: string) => errors.push({ code, message });
  const W = (code: string, message: string) => warnings.push({ code, message });
  const text = String(script || ''); const n = norm(text);
  const bodyNorm = n;
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (/[—–]/.test(text)) E('em_dash', 'Em or en dash found. Use a comma or a period.');
  for (const w of BANNED_WORDS) if (new RegExp(`\\b${w.replace(/[-]/g, '[- ]')}(s|ed|ing)?\\b`, 'i').test(text)) E('banned_word', `Banned word: "${w}".`);
  for (const p of BANNED_PHRASES) if (bodyNorm.includes(norm(p))) E('banned_phrase', `Banned phrase: "${p}".`);
  if (/\[[^\]]*\]|\(insert[^)]*\)/i.test(text.replace(/\[PROOF NEEDED:[^\]]*\]/g, ''))) E('placeholder', 'Unfilled placeholder in brackets.');
  if (/_{3,}/.test(text)) E('placeholder', 'Unfilled blank (a run of underscores) still in the text.');
  if (/#\w+|^\s*[-*•]\s|^\s*\d+[.)]\s|^#+\s|\*\*/m.test(text)) E('markup', 'Hashtag, bullet, numbered-list syntax, header or bold found.');
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) E('emoji', 'Emoji found.');
  if (/!/.test(text)) W('exclamation', 'Exclamation mark found.');
  const allHooks = [hook, ...hooks].filter(Boolean);
  for (const h of allHooks) {
    const hWords = norm(h).replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
    if (hWords.length < 5) continue;
    const bodyToks = n.replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i + 5 <= hWords.length; i++) {
      const gram = hWords.slice(i, i + 5).join(' ');
      if (bodyToks.join(' ').includes(gram)) { W('hook_echoed', `Body echoes 5+ words from a hook ("${gram}..."). The body must work after ANY of the hooks, not quote one specifically.`); break; }
    }
  }
  if (ctaKeyword) {
    const last = paras[paras.length - 1] || '';
    const re = new RegExp(`comment\\s+"${ctaKeyword}[,.]?"[^.]*\\bi['’]ll\\s+send\\s+you`, 'i');
    if (!re.test(norm(last))) E('cta_shape', `Last paragraph must contain: Comment "${ctaKeyword}" and I'll send you ...`);
    if ((text.match(new RegExp(`"${ctaKeyword}`, 'gi')) || []).length > 1) W('cta_repeated', 'CTA keyword appears more than once.');
    if (last.split(/(?<=[.?!])\s+/).length > 2) W('cta_long', 'CTA paragraph is more than 2 sentences.');
  }
  const wc = words(text);
  if (wc < wordRange[0] * 0.85 || wc > wordRange[1] * 1.25) E('word_count', `Word count ${wc} far outside ${wordRange[0]}-${wordRange[1]}.`);
  else if (wc < wordRange[0] || wc > wordRange[1]) W('word_count_soft', `Word count ${wc} outside ${wordRange[0]}-${wordRange[1]}.`);
  const sents = sentences(text), lens = sents.map(words), avg = lens.reduce((a, b) => a + b, 0) / (lens.length || 1), sorted = [...lens].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)] || 0;
  if (format === 'reel') {
    if (median < 9) W('rhythm_staccato', `Median sentence is ${median} words (Gabriel's is about 15). Too choppy.`);
    if (median > 22) W('rhythm_long', `Median sentence is ${median} words. Too long for speech.`);
    let run = 0, maxRun = 0; for (const l of lens) { run = l <= 6 ? run + 1 : 0; maxRun = Math.max(maxRun, run); } if (maxRun >= 3) W('fragment_chain', `${maxRun} short fragments in a row.`); if (!lens.some((l) => l >= 22)) W('rhythm_flat', 'No long explanatory sentence (22+ words).');
    // Not a length penalty (long chained sentences are the goal here) — a template tell: three
    // sentences in a row at the exact same word count reads mechanical regardless of how long they are.
    let sameRun = 1, maxSameRun = 1; for (let i = 1; i < lens.length; i++) { sameRun = lens[i] === lens[i - 1] && lens[i] > 0 ? sameRun + 1 : 1; maxSameRun = Math.max(maxSameRun, sameRun); } if (maxSameRun >= 3) W('uniform_sentence_length', `${maxSameRun} sentences in a row are the exact same length (${lens[0] ? 'around ' + sorted[Math.floor(sorted.length / 2)] : ''} words). Reads templated, vary the rhythm.`);
  }
  const ingTails = (text.match(/,\s+(ensuring|maximizing|optimizing|enabling|allowing|helping|making sure)\b[^.?!]*/gi) || []);
  if (ingTails.length) W('ing_tail', `Filler "-ing" tail: "${(ingTails[0] || '').trim()}". State the consequence as its own plain sentence or cut it.`);
  if (/(^|[.?!]\s+|\n)(imagine|picture)\b/i.test(text)) W('imagine_opener', '"Imagine" / "Picture" opener found. Use a direct "say you..." example.');
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.some((l) => /^\(.*\)$/.test(l) || /^\[.*\]$/.test(l) || /^[A-Z][A-Z ]{2,20}:/.test(l)) || /\((pause|beat|cut|b-?roll|look|smile|point)[^)]*\)/i.test(text)) E('stage_direction', 'Stage direction, label or camera note found. The script must be pure spoken text.');
  if (format === 'reel' && !/\b(time|hours?|minutes?|leads?|money|revenue|clients?|customers?|systems?|automat\w*|admin|onboarding|roi|headaches?|faster|speed|simple|save|saves|saving|cash|sales|pipeline|workflow|process)\b/i.test(text)) W('icp_outcome', 'No business outcome in the ICP\'s terms (time, leads, money, simplicity, fewer headaches) found. Add the concrete outcome.');
  if (/\bliterally\b/gi.test(text) && (text.match(/\bliterally\b/gi) || []).length > 1) W('literally', '"literally" used more than once.');
  if (/\b(honestly|genuinely)\b.*\b(honestly|genuinely)\b/i.test(text)) W('filler_adverbs', 'honestly/genuinely repeated.');
  const antithesis = (text.match(/\b(it['’]?s|that['’]?s|this is) not\b[^.?!]*[.?!]\s*(it['’]?s|that['’]?s|this is)\b/gi) || []).length; if (antithesis > 2) W('antithesis', `"It's not X. It's Y." used ${antithesis} times.`);
  const beforeCta = paras.length > 1 ? paras[paras.length - 2] : '', slogan = sentences(beforeCta).pop() || ''; if (slogan && words(slogan) <= 5 && !/,/.test(slogan) && format === 'reel') W('slogan_close', `Closing line before the CTA looks like a slogan: "${slogan}".`);
  // Recap-list closer: a sentence made of 3+ short comma-separated imperative fragments right before the
  // CTA ("Start with X, map it, assign ownership, then automate Y.") reads as a bullet list restating the
  // body, not something a person says. Scoped to the closing paragraph only: the same fragment shape is
  // normal mid-script speech (a quick noun list, a 3-step aside) and false-flags there.
  for (const candidate of sentences(beforeCta)) {
    const parts = candidate.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3 && parts.every((p) => words(p) <= 5)) { W('recap_list', `Closing line reads like a bullet-point recap of the steps: "${candidate}".`); break; }
  }
  if (/\bhe\b/i.test(text) && /\bClaude\b/.test(text)) W('claude_he', 'Claude referred to as "he".');
  for (const h of HEDGES) if (bodyNorm.includes(norm(h))) E('hedge', `Hedge word: "${h}". State it, don't soften it.`);
  const metaphorRe = new RegExp(`\\b([a-z]+)\\s+(${ABSTRACT_METAPHOR_NOUNS.join('|')})\\b`, 'gi');
  for (const m of text.matchAll(metaphorRe)) W('abstract_metaphor', `Decorative abstract phrase "${m[0]}". Name the real thing instead (what document, what step, what tool).`);
  const threeRe = /\b([a-z]+),\s+([a-z]+),?\s+and\s+([a-z]+)\b/gi;
  for (const m of text.matchAll(threeRe)) { const [, a, b, c] = m; if ([a, b, c].every((w) => w.split(' ').length === 1 && w.length <= 12)) W('rule_of_three', `Possible decorative rule-of-three: "${m[0]}". Keep only if each item is a distinct concrete action.`); }
  const allowed = norm(`${hook} ${inputText} ${(proof || []).join(' ')}`);
  if (FIRST_PERSON_CLAIM.test(text)) { const m = text.match(FIRST_PERSON_CLAIM)?.[0] || ''; if (!norm(`${hook} ${inputText}`).includes(norm(m))) W('invented_claim', `First-person claim "${m}": Gabriel's own results are never invented.`); }
  const numRe = new RegExp(`\\b(\\d+[\\d,.]*\\s?(%|x|hours?|minutes?|seconds?|days?|weeks?|months?|times)?|(?:${NUM_WORDS}) (?:hours?|minutes?|seconds?|days?|weeks?|times))\\b`, 'gi'); const unsourced: string[] = [];
  for (const m of text.matchAll(numRe)) { const raw = m[0].trim(); const digits = raw.match(/\d+[\d,.]*/)?.[0] || raw.split(' ')[0]; if (!allowed.includes(norm(digits)) && !/^(1|2|3|4|5|6|7|8|9)$/.test(digits) && !/^(19|20)\d\d$/.test(digits)) unsourced.push(raw); }
  const small = [...text.matchAll(/\b(\d+)\s(hours?|minutes?|seconds?|days?|weeks?|months?|times|%)/gi)].map((m) => m[0]).filter((x) => !allowed.includes(norm(x.match(/\d+/)?.[0] || '')));
  // A hook is one sentence read before anything else: a fabricated number there is maximally visible
  // and cheap to retry on, so it's a hard error here even though the same pattern is only a warning
  // in a full script (where the editor rewrite loop, not a full regeneration, fixes it).
  const numFlag = format === 'hook' ? E : W;
  for (const u of new Set([...unsourced, ...small])) numFlag('unsourced_number', `Number "${u}" is not in the inputs or PROOF. Possible fabrication.`);
  for (const m of text.matchAll(/\b(at least|about|around|over|for)?\s*(a|one|two|three|several|few|\d+)\s+(days?|weeks?|months?|years?)\b/gi)) if (!allowed.includes(norm(m[0].trim()))) numFlag('unsourced_duration', `Duration "${m[0].trim()}" is not in the inputs or PROOF. Possible fabrication.`);
  for (const phrase of VAGUE_TIME_PAYOFFS) if (bodyNorm.includes(norm(phrase))) numFlag('vague_time_payoff', `"${phrase}" is a vague time idiom standing in for a real payoff. Name the actual task, document or number instead.`);
  const toks = (t: string) => norm(t).replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean), mine = toks(text); for (const sm of samples) { const grams = new Set<string>(), st = toks(sm); for (let i = 0; i + 8 <= st.length; i++) grams.add(st.slice(i, i + 8).join(' ')); for (let i = 0; i + 8 <= mine.length; i++) if (grams.has(mine.slice(i, i + 8).join(' '))) { W('copied_from_sample', `8+ word run copied from a voice sample: "${mine.slice(i, i + 8).join(' ')}...".`); break; } }
  if (/\[PROOF NEEDED/.test(text)) W('proof_needed', 'Script contains a [PROOF NEEDED] marker. Resolve before production.');
  return { errors, warnings, stats: { words: wc, sentences: lens.length, avg_sentence: +avg.toFixed(1), median_sentence: median, max_sentence: Math.max(0, ...lens) } };
}
export default lintScript;
