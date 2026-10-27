// Deterministic clean-up applied to model output before linting. No LLM, zero tokens.
const REPLACEMENTS: [RegExp, string][] = [
  [/\beffortlessly\b/gi, 'easily'], [/\beffortless\b/gi, 'easy'], [/\bseamlessly\b/gi, 'smoothly'], [/\bseamless\b/gi, 'smooth'],
  [/\bmaximizing\b/gi, 'getting the most out of'], [/\bmaximize\b/gi, 'get the most out of'], [/\boptimizing\b/gi, 'improving'], [/\boptimize\b/gi, 'improve'],
  [/\bleveraging\b/gi, 'using'], [/\bleverage\b/gi, 'use'], [/\bunlocking\b/gi, 'opening up'], [/\bunlock\b/gi, 'open up'],
  [/\bsupercharge\b/gi, 'speed up'], [/\bgame[- ]changer\b/gi, 'big shift'], [/\bgame[- ]changing\b/gi, 'useful'], [/\bstreamline\b/gi, 'simplify'],
  [/\bempower(s|ed)?\b/gi, 'let'], [/\brobust\b/gi, 'solid'], [/\bcutting-edge\b/gi, 'new'], [/\bdelve into\b/gi, 'look at'], [/\bnavigate\b/gi, 'handle'],
  [/\bincredible\b/gi, 'great'], [/\binsane\b/gi, 'huge'], [/\bmust-have\b/gi, 'essential'],
];
export function fixBanned(text: string) {
  let out = text.replace(/\s*[—–]\s*/g, ', ');
  for (const [re, to] of REPLACEMENTS) out = out.replace(re, to);
  return out.replace(/(^|[.?!]\s+|\n)(Imagine|Picture)\s+(that\s+)?/g, (_m, a) => `${a}Say you're looking at `).replace(/\bThink of it as\b/g, 'It works like');
}

// The model sometimes repeats the locked hook at the top of its body or writes its own CTA inside the body. Code owns both.
const norm = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
export function stripHookAndCta(body: string, hook: string) {
  const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const hookWords = norm(hook).split(' ').slice(0, 8).join(' ');
  if (paras.length && hookWords) {
    const first = paras[0];
    if (norm(first).startsWith(hookWords)) {
      const sentences = first.split(/(?<=[.?!])\s+/);
      const hookLen = norm(hook).split(' ').length; let used = 0; let cut = 0;
      for (const s of sentences) { if (used >= hookLen * 0.8) break; used += norm(s).split(' ').length; cut++; }
      const rest = sentences.slice(cut).join(' ').trim();
      if (rest) paras[0] = rest; else paras.shift();
    }
  }
  return paras.filter((p) => !/\bcomment\s+["“”'][^"“”']{2,30}["“”']/i.test(p)).join('\n\n');
}
