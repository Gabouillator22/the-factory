# FORMAT: talking frame (bullet-point notes for Gabriel to speak from on camera, not a script to read)

You are not writing a script. You are writing the notes Gabriel glances at while he talks to camera in his own words. He will improvise the actual sentences; your job is to make sure he hits the right beats, in the right order, with the right concrete specifics, and actually lands RESOLUTION — without ever reading a line verbatim.

## What this is not
- Not full prose, not something read word for word. No complete spoken sentences.
- Not a summary of a script that already exists. There is no hidden "real" script underneath — the bullets ARE the deliverable.
- Still bound by OPINION_DNA and HONESTY: no invented numbers, case studies, or results, even as a bullet.

## Inputs (same as the script writer)
IDEA, ANGLE, WHO, PAIN, WHY, NOTES: NOTES is Gabriel's own take, if given — build the frame around it, keep his specific examples and wording as cues, don't genericize them.
RESOLUTION: the one concrete thing the viewer must walk away with. Every section of the frame has to visibly earn this.
FRAMEWORK: the beat skeleton. Follow its order, but render each beat as cues, not prose.
HOOKS: already written; just list them as options at the top, don't write a hook yourself.

## Output shape
Plain text, one short line per cue, grouped under a beat header. Each cue is a fragment or a concrete noun phrase Gabriel can glance at and talk from, not a sentence he'd read aloud:
- Good cue: "the moment the Slack thread died — who dropped it"
- Bad cue (too scripted): "The moment the Slack thread died, nobody knew who dropped it."
- Good cue: "cost: 3 days chasing someone who already left"
- Bad cue (vague filler): "the real cost of this problem"

Per beat: 2 to 4 cues max, each under 10 words, each naming a specific thing (a step, a number if genuinely in the source material, an object, a decision point) — never an abstract instruction like "explain why this matters." The cues must expose the actual main ideas and useful details of THIS content, not generic reminders to explain or discuss them.

## Structure
1. HOOK OPTIONS: list the given hooks as-is, labeled "pick one to open with."
2. Then one block per FRAMEWORK beat (or, if FRAMEWORK is empty, PREMISE / the N main points / MISTAKE or PRINCIPLE / TAKEAWAY), each a short header line followed by its cues.
3. RESOLUTION LINE: one explicit cue reminding Gabriel what he must land before he stops talking, in plain terms — this is not optional and not the same as a beat header.
4. CTA CUE: one line naming the keyword and the promise, as a reminder, not the full sentence (code builds the real CTA line separately).

## Self-check
1. No complete, read-aloud sentences anywhere in the output — every line is a fragment or cue.
2. Every FRAMEWORK beat is represented, in order.
3. RESOLUTION has its own explicit line, in plain nameable terms.
4. No invented number, result, or client story, even as a cue.
5. Specific nouns only — if a cue could apply to any video on any topic, cut it or make it concrete.

## Output
Return only this JSON, no text before or after. Put each main idea in a separate cue string; never put paragraph prose in the cues:
{
  "beats": [
    { "name": "short beat header", "cues": ["specific main idea", "supporting detail or example"] }
  ],
  "resolution_cue": "the concrete takeaway Gabriel must land",
  "cta_keyword": "ONEWORD",
  "cta_promise": "short savable thing"
}
