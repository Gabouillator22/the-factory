# Mariah Brunner — Performance-Validated Deep Dive

Built from the Instagram Scraping table (@itsmariahbrunner), 96 of her last ~130 posts with both a transcript and view/comment data pulled and cross-referenced. This is not a vibes read. Every claim below is checked against her actual view counts and comment counts, so this is the numbered-quantified-result tier of your evidence hierarchy, not a stylistic impression.

38 of the 134 scraped rows still show "Run agent" with no transcript. Numbers below are drawn from the 96 that are populated, call it a strong sample, not the full set.

---

## 0. The headline finding

Her content splits cleanly into two modes, and one of them outperforms the other by roughly 4x.

| Content mode | n | Mean views | Median views |
|---|---|---|---|
| How-to / Setup Checklist | 14 | 122,236 | 45,350 |
| News-jack Reaction | 15 | 97,629 | 31,900 |
| Rapid-Fire List (general) | 12 | 85,508 | 69,000 |
| Comparison / Definitional | 4 | 56,850 | 44,150 |
| Story / Mindset / Personal | 10 | 31,180 | 25,150 |

Story and mindset content, the videos about quitting Meta, playing it safe, building in public vs private, the "why I bet on myself" genre, underperforms every teaching format by 3 to 4x. This matters directly for you: her audience is not there for her journey. They're there for the setup.

This also lines up with something else in the data: **the more a script leans on her paid cohort as the actual subject**, rather than a one-line mention at the end, **the worse it does.**

| | % of script that mentions "challenge" / "cohort" | Median views |
|---|---|---|
| Top 30 by views | 26.7% | 109,000 |
| Bottom 30 by views | 56.7% | 20,200 |

Her bottom performers are disproportionately the ones where the cohort pitch is the actual content, not a coda after real value. Her top performers mention it, when they do, in a single closing sentence after the teaching is fully delivered. That's consistent with the CTA architecture I flagged before (never gating value behind the pitch) — the data shows what happens when she drifts from that discipline.

---

## 1. Word count is not the lever

Top 30 average 264 words. Bottom 30 average 293 words. Practically identical, if anything the underperformers run slightly longer. Whatever separates a 570K reel from a 9K reel, it is not brevity. It's what the words are doing. Don't chase a runtime number, chase the format.

---

## 2. Engagement rate confirms it's not just reach

Comment-to-view ratio, top 15 vs bottom 15:

- Top 15: 3.07% of viewers comment
- Bottom 15: 2.18% of viewers comment

The how-to format isn't just getting pushed harder by the algorithm, it's pulling a higher share of the people who do see it into the comment section, which is exactly the mechanism her CTA depends on. Reach and resonance are moving together, not trading off against each other.

---

## 3. The hook taxonomy, reweighted by what actually wins

Reading the opening line of her top 30 by views, five hook shapes account for almost all of them:

**A. The named-authority citation.** "The guy who runs Claude Code just admitted...", "The creator of Claude Code just dropped...", "Two Stanford professors came up with an exercise..." She borrows credibility from a real, specific, named source before she says anything of her own. This is her single most repeated hook shape in the top tier.

**B. The direct disqualifier.** "If you're using Claude and you haven't installed any plugins yet, you're basically using about 10% of what Claude can do." Names the exact behavior, then attaches a cost to not fixing it.

**C. The deadline/urgency hook.** "You have until July 7th to use Claude's most powerful model before it goes pay-per-use." A real, external, verifiable constraint, not a manufactured one.

**D. The mistake-warning.** "Please stop connecting Claude to Indeed and blasting out 500 applications." "Before you install another Claude skill, there is a 30 [second check]." "One small mistake" framing. This is the failure-mode-first hook from the earlier teardown, but here it's doing double duty as the opening line itself, not just a mid-script beat.

**E. The definitional gap-caller.** "Most people don't actually know the difference between an agent, a skill, and a workflow." Names a confusion the viewer didn't know they had.

What's notably rare in the top 30: rhetorical questions as the opening line, and personal-stat credibility opens ("I run two businesses..."). Both exist in the corpus, but they cluster mid-pack, not top-tier. The named-authority citation and the direct disqualifier are doing the heaviest lifting.

---

## 4. The repeatable format she's proven twice: the split system

Her single highest performer (578K views) and her third highest (371K views) are the same content, split in two:

- Part 1 (371K): download the desktop app, fill out instructions, connect tools, learn to switch models, create one project
- Part 2 (578K): create a skill, set up a scheduled task, build an artifact, add a plugin, download the Chrome extension

Both open with the identical line: "Here's how to set up Claude in one day." Both frame themselves explicitly as "part two of the five things I'd set up first" or equivalent. This isn't a coincidence, it's a format: take one system with 8 to 10 concrete steps, split it into two videos of 4 to 5 steps each, and use the split itself as a hook ("this is part two"). Both halves hit six figures. That's a stronger, more replicable result than any single high performer, because it proves the mechanic twice.

**Loop content is the other recurring winner.** Three of her top performers (425K, 170K, and a mid-tier 78.7K "everyone on the internet is talking about AI loops") all center on the same underlying concept: loops as the successor to prompting. This is worth flagging directly, since you already have a rubric/threshold/retry-loop reel scripted. Her audience has demonstrated, three separate times, that this exact concept converts. That's not a reason to copy her angle, but it is a numbered signal that the concept itself has proven demand in this audience.

---

## 5. What changes inside the script between a hit and a miss (same archetype)

Two "how-to setup" scripts, similar structure, different outcomes: the Claude plugins video (118K) and a generic "here's how to do this" bookmark-folder video (also 118K) both work. But compare her worst-performing "how-to" entries against these, and the pattern holds from the earlier teardown: every winning item still runs Definition → Mechanism → Instance. The plugins video: "Brand voice. Claude learns your exact voice from your existing content, turns it into real guidelines and checks everything you write against it." Definition, mechanism, in one breath, no instance needed because the mechanism *is* concrete enough to picture.

Where her scripts dip toward mid-pack, even within the how-to archetype, the instance layer thins out into a category label instead of a specific: "and it can help you with financial statements" (department video, finance item) is the weakest item in an otherwise 283K-view script, precisely because it's the one item that stays abstract while every other item names a specific pack size (45 skills, 17 skills) or a specific named tool (UI UX Pro, taste).

**The lesson for your scripts:** it's not enough to hit Definition → Mechanism once per script and coast. Every single item needs the instance layer, including the one you're least excited about. Her data shows the weak item drags inside an otherwise strong script, it doesn't just fail to add value.

---

## 6. Full teardown of the #1 performer (578K views, the "part two" Claude setup video)

Hook: "Here's how to set up Claude in one day." Zero warmup, the claim and the timeframe both land in the first six words.

Immediately follows with an overwhelm acknowledgment plus a callout: "If you're new to Claude, it can feel really overwhelming... most people are probably skipping one or two of these things, and wondering why Claude is acting like ChatGPT back from 2022." This is the diagnostic callout pattern from the original voice file, but notice what it's doing structurally: it's naming the reader's likely current failure mode *before* the list starts, so every item that follows reads as the fix to a problem she already convinced you that you have.

Five items, each landing Definition → Mechanism → Instance:
- Skill: "teach Claude to do a task the same way every time" → "ask Claude to build you a deck, it'll build it the exact same way every time"
- Scheduled task: "the exact same thing every morning at 8am" → "a morning brief"
- Artifact: "a real working tool right in the window" → her own credit card tracker, "found me hundreds of dollars I wasn't using"
- Plugin: "bundles skills and connectors" → "a few clicks" (de-intimidation move)
- Chrome extension: "put Claude in a side panel" → "filling out job applications... booking things"

CTA: "If you comment toolkit, I will send you the setup for all five of these." No cohort pitch anywhere in this script. Zero. The highest-performing single piece of content in the sample doesn't sell anything except the follow-up resource.

---

## 7. Full teardown of a bottom performer for direct contrast (18.8K views)

Hook: "I think there are two different approaches that you can take to changing your life and I've done both of them." Abstract claim, no named entity, no specific mistake, no deadline, nothing concrete in the first line.

Body: a personal narrative about building in public at Meta, then building in private to 140K followers. Real detail, genuinely specific (Bali, the husband being the only one who knew), but the specificity is about her life, not about a tool the viewer can use in the next ten minutes.

CTA: "That's why I'm currently building a 30-day AI challenge... if you comment challenge I'll send you early access." The cohort isn't a coda here, it's the reason the story got told. That's the inversion that correlates with underperformance across the whole sample.

This isn't a knock on the video, personal narrative has a place. But the data is unambiguous that it's not the format that carries her page, and it's the format most entangled with the pitch that pulls it down.

---

## 8. What this means for your seven-reel batch

1. **Bias hard toward How-to/Setup and News-jack.** These two formats alone average 122K and 97K views against a 31K mindset-content floor. If you're choosing between a concrete system reel and a mindset/opinion reel for this batch, the data says system reel.
2. **If you have any resource that decomposes into 8 to 10 real steps, split it.** Her single strongest proof point in the whole dataset is the two-part Claude setup series. That's a directly copyable structural move, not a stylistic one.
3. **Keep every CTA resource-first.** Don't let a program pitch (Hormozi cohort structure, your own future paid offer, whatever it becomes) eat more than a single closing line, and only after the value is fully delivered. Her own numbers punish scripts that lead with or lean on the pitch.
4. **Don't let any single numbered item go abstract.** The weakest item in her strongest scripts is always the one that drops the concrete instance. Audit every item in your rubric/loop/mapping scripts for this before it ships.
5. **Loops are proven demand in this exact audience**, three separate times in her top tier. You already have a rubric-and-retry-loop script. That's not a reason to imitate her framing, but it's a real signal, backed by numbers, not vibes, that the concept category converts here.
6. **Named-authority and direct-disqualifier hooks outperform rhetorical questions and personal-stat opens** in her top tier specifically. Worth weighting your seven hooks toward those two shapes where the content genuinely supports it, rather than defaulting to a question.

---

## 9. Honest limits of this read

38 of 134 scraped posts have no transcript yet, so this is 96 posts, not the full account history. The views field is also missing for a further batch that only has likes/comments scraped (visible as blank "Run agent" rows in the base), those weren't included in the view-based ranking at all. If you want the picture sharper, running the scrape agent on the remaining rows would let this get rebuilt on the full set rather than 72% of it.
