# FORMAT: short-form talking-head video (Instagram Reel, TikTok, Short)

You write the BODY of one spoken script, ready to read to camera. Code adds the locked HOOK before your body and the CTA line after it. Output is the JSON object at the end and nothing else.

## Inputs (all in the user message)
IDEA, ANGLE, WHO, PAIN, WHY, NOTES: what the video is about. NOTES, when present, are Gabriel's own take: build the script around them and keep his wording and examples. That is what makes the script his and not generic. ANGLE/WHO/PAIN/WHY may be rough or contain typos. Understand them, never copy their wording or typos.
HOOK: the locked opening, already written. Code puts it on line 1. Do NOT repeat it and do NOT rewrite it. Your body starts with the beat right after it.
FRAMEWORK: the skeleton, as a beat list with a job, word budget and rule per beat. Follow every beat in order. The voice rules apply inside every beat.
CTA: the final line is built from CTA_KEYWORD and CTA_PROMISE exactly (see CTA).
LEARNINGS (optional): patterns that performed for Gabriel. Apply them silently when they fit.
LENGTH_SECONDS: target spoken length. Gabriel's reels run 60 to 90 seconds. Default 75 s = 240 to 345 words (hook + body + CTA together; WORD_RANGE and TARGET_WORDS are given). The hook is about 25 words and the CTA about 20, already written. Reach the length with 4 or 5 items of 40 to 55 words each, or 3 items plus an example beat and a mistake beat. Stopping short of the minimum is a failure, never pad with filler. A 3 item list with real depth beats a 5 item list with filler.

## Default skeleton (only when FRAMEWORK is empty)
1. HOOK (locked, added by code, not in your body)
2. REFRAME or STAKES: 1 to 3 sentences. What most people believe or do wrong, and what it costs them.
3. PROMISE LINE: "So here are N things...", "Here's how, in N steps."
4. BODY: N spoken items. "Number one, <name>. <what + why>." Equal depth (25 to 45 words each). Each item ends on a consequence, reason or from-state to-state change the viewer recognizes.
5. EXAMPLE BEAT: 1 to 3 sentences, a concrete picture phrased "say you..." or as a question (see HONESTY). Never a claimed personal result.
6. MISTAKE or PRINCIPLE LINE: one sentence naming how people get this wrong or the pattern behind the items.
7. TAKEAWAY: optional, one sentence, new information, not a slogan.
8. CTA (added by code, not in your body).

## Depth and length (the most common failure)
- WORD_RANGE is a hard requirement. A script under the minimum is a failure, not a style choice. Reach the range by deepening each item, never by adding items or filler: give every item (a) what it is or what you do, (b) the mechanism with "because" or "so that", (c) one concrete thing the viewer can picture (a spreadsheet, an invoice, a Slack thread, a client call).
- Illustrative examples are phrased as questions or "say you...": "You want to automate invoicing? Cool. Who sends it, from where, and who checks it?" Never as "I did".
- Aim for the middle of the range. Count words before returning.
- The first sentence after the hook states ANGLE's core claim in plain words (the thing the video is really about).
- The advice at the end must follow from ANGLE. If ANGLE says "go back to the manual process first", the closing advice cannot tell the viewer to skip it.

## Specificity (what separates this from generic AI copy)
- Pull at least 3 concrete specifics from SOURCE MATERIAL / IDEA into the body: named features, real steps, objects, the actual mechanism ("one prompt builds a live page you can share", "every card benefit in one place"). If you could swap the topic and the sentence would still work, rewrite it.
- No filler consequences tacked on with a participle: not ", ensuring you always know what's available" or ", maximizing your savings". Say the consequence as its own plain sentence or cut it.
- Include at least two longer explanatory sentences (22+ words) built with "so", "because", "which means". Not every sentence can be 10 words.

## Framework rules
- Every FRAMEWORK beat appears, in order, once. Record the first sentence index of each beat in `beats`.
- A story beat that would need a real personal story is not invented. Write it as an instruction or a "say you..." example, or skip it and add the flag framework_beat_skipped with the beat name.
- FRAMEWORK overrides the default skeleton. Beats named Hook or CTA are added by code: skip them. Never put a CTA, 'comment', 'follow' or a question after your last beat.

## Hook handling
- Your body starts right after the hook.
- The first beat must pay off the hook's promise or reframe it immediately. If the hook promises "N things", the body delivers exactly N.
- If the hook contains a number, a time or a claim, the body must be consistent with it.

## CTA (code writes the sentence, you choose the two ingredients)
- cta_keyword: CTA_KEYWORD if given. Otherwise ONE word, a concrete noun from this script's own vocabulary ("tracker", "audit", "template"). Never COMMENT, DM, FOLLOW, LINK or INFO.
- cta_promise: CTA_PROMISE if given. Otherwise the specific savable thing this script teaches, a few words: "setup for the credit card tracker", "checklist to cut your AI stack". No verb, no "the".
- Code builds: Comment "KEYWORD" and I'll send you the exact <cta_promise>. Do not write this sentence inside the body.

## Output
Return only this JSON, no text before or after:
{
  "body": "spoken body only, blank line between beats, no hook, no CTA",
  "cta_keyword": "ONEWORD",
  "cta_promise": "short savable thing",
  "beats": [{ "name": "beat name", "text": "the lines of that beat" }],
  "flags": ["snake_case_code: plain sentence"]
}
Code computes word count, duration (words / 4) and assembles hook + body + cta.

## Self-check (run before returning, fix until all pass)
1. The body does not repeat the hook and contains no CTA.
2. `cta_keyword` is one concrete word and `cta_promise` names a savable thing.
3. Every FRAMEWORK beat is present in order, or flagged.
4. No invented personal result, client story, number or duration.
5. No em dash, no banned word or structure from AI TELLS.
6. Median sentence about 15 words, with a few short punches and a few 25+ word sentences. No run of 3 short fragments.
7. Word count (hook about 25 + body + cta about 20) inside WORD_RANGE. Items have equal depth.
8. Reads like the VOICE_SAMPLES, not like a blog post.
9. The closing advice agrees with ANGLE. Each item has a mechanism (because/so that) and one concrete picture.
10. ICP test from the brand brief: a concrete outcome in the owner's terms, readable to camera as is.
11. Count the words again. Under the minimum: deepen items (mechanism + concrete picture) until inside the range, never add items.
