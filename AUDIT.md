# AUDIT — writing pipeline (2026-10-27)

## Requested voice-source files: not found
Searched the entire filesystem (home directory, repo, Desktop, Documents): `VOICE_DNA.md`, `OPINION_DNA.md`, `AI_Writing_Blacklist.xlsx`, `MARIAH_BRUNNER_VOICE_PATTERNS.md`, `MARIAH_TEARDOWN_educational_mechanics.md` do not exist anywhere on this machine. Not empty, not unreadable — absent. Per the task's own instruction ("if the xlsx is empty or unreadable, stop and tell me"), this is reported rather than fabricated under those names.

What already serves the same function, loaded fresh from disk on every generation (not paraphrased into prompt strings — read at runtime):
- `prompts/core/brand.md` — ICP, mission, shoot-ready rules.
- `prompts/core/voice.md` — rhythm, signature transitions, teaching mechanics (Definition/Mechanism/Instance, the "just" move, constant zoom, thematic discipline).
- `prompts/core/honesty.md` — opinion/fact lanes, no invented claims (this is the existing OPINION_DNA equivalent).
- `prompts/core/ai-tells.md` — banned vocabulary and structures (the existing blacklist equivalent, as markdown rules, not a spreadsheet).
- `db/writing/voice-samples.json` — 8 of Gabriel's real published reels, used as few-shot style anchors (the existing "style anchor" equivalent).

## How a hook currently goes from template to final text
1. UI: `components/script-studio.tsx` — up to 3 hook templates linked per piece via `piece_hooks` (ordered join table).
2. Fill: `app/api/pieces/[id]/hooks/fill/route.ts` calls `prompts/agents/hook-filler.md` once per linked template, one candidate + one alternative per call, picks the first.
3. Generate: `lib/writing/pipeline.ts` `resolveHooks()` re-fills every linked template fresh on each "Generate script" click (same hook-filler agent), passes all filled hooks to the writer as `HOOKS` (plural) so the body is continuity, not tied to one hook (shipped in the previous session, in response to Gabriel's hook-testing workflow request).
4. No critic/scoring pass exists before a hook is used. No "why this hook" reasoning is surfaced. This is the real gap behind the garbled hook 3 in the negative examples: a template-forced fill with no quality gate.

## Script generation
`app/api/agents/generate-script/route.ts` → `lib/writing/pipeline.ts` `runWritingPipeline()`. Writer prompt = `buildWriterSystemPrompt()` (`lib/writing/prompt.ts`) concatenating brand + voice + honesty + ai-tells + the format file (`prompts/formats/reel.md` for Reels) + 3 voice samples. Model: per-agent binding in `agent_model_bindings` (writers currently GPT-5.4, not GPT-4o — the task description's "currently GPT-4o" is stale; verified live in DB).

## Lint (`lib/writing/lint.ts`)
Deterministic, already catches: em/en dashes, banned words/phrases, placeholders, markup, emoji, CTA shape, word count, sentence rhythm, `-ing` filler tails, imagine/picture openers, stage directions, antithesis repetition, slogan closers, unsourced numbers/durations, hook-echo, copied-sample phrases. Runs after every generation; failures trigger up to 2 editor rewrite passes (`prompts/agents/editor.md`).

**Missing, and directly responsible for the 3 negative examples:** no check for abstract-noun stacking ("onboarding chaos", "consistency machine" — exactly what slipped through), no hedge-word check (might/could potentially/can help/tends to), no rule-of-three-as-decoration check.

## Grounding / Facts
No mandatory "Facts" block exists. This is intentional, not an oversight: Gabriel explicitly said in this same session ("Alright I'm about to do the first waterfall test... can you confirm..." thread, and earlier: *"forget about that we have no proof or audits these are just ideas"*) to drop proof/audit gating. The current system allows plain instructional writing without first-person claims; `lint.ts`'s `unsourced_number`/`unsourced_duration`/`invented_claim` checks already catch invented specifics as warnings, routed through the editor rewrite loop. **This audit does not reintroduce a blocking Facts gate** — see the final report for the explicit resolution.

## Model/temperature config
Already exists: `agent_model_bindings` table (per-agent `model_id`, `temperature`, `max_tokens`), editable via `/settings/ai` and `/agents/writers`. Not a new feature to build; values are tuned as part of this pass (see report).
