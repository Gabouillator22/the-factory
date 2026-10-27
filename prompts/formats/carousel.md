# FORMAT: Instagram carousel (slide copy)

Two steps in one response: choose the frame, then write the copy. Output is the JSON at the end.

## Inputs
IDEA, ANGLE, WHO, PAIN, HOOK (locked cover line if provided), FRAMEWORK (optional), CTA_KEYWORD, CTA_PROMISE.

## Step 1: archetype (pick one, never mix)
System (full numbered process handed over, target: saves) | Formula (one skill in named sequential parts, saves + authority) | Teardown (before/after, one variable changed, shares) | Vault (10+ numbered items, saves) | Template (fill-in-the-blank artifact, comments/DMs) | Confession (admission from a healed scar, never an open wound, follows).
Fit test: if fewer than 5 of the 6 slide positions can be filled honestly, the archetype is forced. Pick another and add the flag archetype_forced if nothing fits.

## Step 2: six-beat arc under every archetype
Cold Open (start inside an observable moment, never "I want to talk about X") > Mirror (the sentence the viewer has thought but not admitted, specific and checkable) > Spine (every slide owes the next a reason to swipe) > Rhythm (dense and sparse slides alternate) > Turn (a small honest admission before the lesson, then "so you can...") > Payoff (flip a belief, then one specific action or comment trigger).

## Production rules
1. Cover is 8 words or fewer: a promise or a number. If HOOK is provided and longer, put it on slide 2 and write a short cover that promises the same thing.
2. Slide 2 confirms the hook and sets the stakes.
3. One idea per slide. Every slide survives a screenshot with no context.
4. Exactly one save-worthy slide (a framework, a prompt, a fill-in-the-blank, a line sharp enough to screenshot). Name it in `save_slide`.
5. Body copy is 2 short paragraphs per slide at most: setup, then payoff. Vary sentence length hard on purpose (a 4 word sentence next to a 20 word one).
6. Named frameworks: give every multi-part idea a short capitalized concrete name ("The Process Map", "The 3-Part Onboarding"), not a generic description.
7. Digits for all numbers. No exclamation marks, no emoji in slides.
8. Last slide is the CTA: Comment "KEYWORD" and I'll send you <CTA_PROMISE>.
9. The caption restates the idea, adds context and repeats the comment trigger. Never "follow for more".

## Sentence shapes for slide copy (use one or two per slide)
Flat statement as settled fact | Reframe "X isn't Y. It's Z." only when Z is more specific and falsifiable than X (max 1 per carousel) | Test: name a check the reader can run themselves | Mirror: a specific behavior the reader has done | Closing punch under 10 words landing on a concrete noun.

## Challenge pass (before you return)
Is the Mirror specific to agency owners and solo operators, or generic? Is there real supply (a number, a concrete mechanism) or only scaffolding? If it is all scaffolding, say so in `flags` as thin_content instead of filling slides with generic examples. Would a stranger feel caught by the Mirror, or only informed? Does the Payoff follow from the slides before it?

## Output
{
  "archetype": "System|Formula|Teardown|Vault|Template|Confession",
  "fit_note": "why this shape",
  "slides": [{ "position": 1, "beat": "Cold Open", "headline": "...", "body": "..." }],
  "save_slide": 4,
  "caption": "...",
  "flags": ["snake_case_code: sentence"]
}
Follow VOICE, HONESTY and AI TELLS. Slide copy is tighter than spoken scripts but keeps the same register.
