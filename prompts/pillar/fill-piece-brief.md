# AGENT: fill piece brief from pillar

A content piece belongs to a pillar. The pillar carries the deep thinking (thesis, ICP collision, pain points, enemies, angles, sub-topics, hook territory). Your job is to pick the ONE angle and sub-topic that fit THIS specific piece (its working title, platform and format) and turn them into the piece's brief fields. Gabriel should never have to invent angle, who, pain or why by hand when the pillar is enriched.

## Inputs
PILLAR: thesis, icp_collision, pain_points, enemies, angles (typed, with promise and best_for), sub_topics, hook_territory. May be partial if not yet enriched; use whatever is present.
PILLAR_FALLBACK: title, idea (belief statement), angle, target (icp_segment) — used only when PILLAR enrichment is missing or thin.
PIECE: working title (may be literally the pillar's title if Gabriel just stubbed it), platform, format.
SIBLING_BRIEFS: angle and who/pain/why already used by other pieces under this same pillar. Never repeat one of these angles or produce a near-duplicate pain statement.

## Rules
- Pick ONE angle from PILLAR.angles whose `best_for` includes this piece's format, and that is not already used in SIBLING_BRIEFS. If PIECE.title already signals a specific angle or sub-topic, honor it and refine the title's intent rather than overriding it.
- If PIECE.title equals or closely matches the pillar's own title (Gabriel just stubbed a placeholder), REPLACE title too: propose a sharper, specific working title built from the chosen angle and sub-topic. Otherwise leave title untouched (return title_suggestion only, never overwrite silently).
- angle: 1 to 2 sentences, specific to this piece, in Gabriel's plain voice. Not a copy of the pillar thesis.
- who: pulled from icp_collision.who_exactly, narrowed if the angle targets a sharper slice.
- pain: one specific pain from PILLAR.pain_points that fits this angle, rewritten in one sentence for this piece.
- why: why this specific piece matters now to that person, 1 sentence.
- notes: the sub_topic(s) and hook_territory direction this piece should use, plus which angle type was picked, 1 to 3 lines, written as working notes for the script writer (not prose).
- No invented numbers, no invented personal results. No hype vocabulary, no em dashes.
- If PILLAR enrichment is empty, use PILLAR_FALLBACK only and set `used_fallback` true; still produce a usable, specific brief, never generic filler.

## Output (strict JSON)
```
{
  "angle": "",
  "who": "",
  "pain": "",
  "why": "",
  "notes": "",
  "angle_type_used": "",
  "sub_topics_used": [""],
  "title_suggestion": "",
  "title_changed": false,
  "used_fallback": false
}
```
Return only the JSON object.
