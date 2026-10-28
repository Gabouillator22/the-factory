# LOT 15: Content creation in 3 independent stages (Core idea, Hooks + CTA, Script)

Standalone prompt. It REPLACES Part 1 of `FACTORY-PROMPT-LOT14-FRAME-AND-IDEA-VALIDATED.md` ("script and frame always produced together"). Part 2 of LOT14 (the new `idea_validated` status) is unchanged and still valid. If Part 1 of LOT14 is already partly built (a `frame` column on `scripts`, a frame extractor, `generate-frame` route), reuse the useful pieces (`prompts/formats/frame.md`, `frameSchema`, the bullet rendering code), but move the storage and the flow as described here, and migrate any existing frame data to the new place. Do not leave two competing frame systems.

## What Gabriel wants (his words, condensed)
Content is built in stages, each with its OWN generate button and its own agent. Nothing is forced to run together:
1. **Core idea** (what the UI used to call "talking frame"). AI ideation on the structure and the ideas of the content: the problem, the main points as bullets, the resolution. It is the core of the content, NOT the script and NOT linked to hooks or framework. It sits in a panel ABOVE the hooks and the script. Gabriel retouches it (edit bullets, add/remove, rework the resolution) BEFORE anything else is generated. It is "my AI agent ideating on the development of the idea".
2. **Hooks + CTA.** Own button. Takes the idea and all fields generated so far (including the retouched core idea) and generates the hooks (up to 3) and the CTA (keyword + promise). He can stop here: idea + hooks + CTA with no script is a valid, complete state.
3. **Script.** Own button for the entire script. It uses the core idea, the chosen hooks and the CTA when they exist. He can skip it and shoot from the core idea bullets.

Each stage can be generated, edited and regenerated independently, in any order that makes sense, and downstream stages never regenerate automatically.

## Hard rules
- Schema only through idempotent `migration/*.js` (pattern `migration/add-script-output-mode.js`), then `npx prisma generate`. Never `prisma db push`. No destructive migrations, no deleting rows or files without asking Gabriel. Never touch `nerve_*`.
- After every `prisma generate` kill EVERY `next dev` (`ps aux | grep next`, kill all PIDs, confirm `lsof -i :3001` is empty) and restart on a fresh `NEXT_DIST_DIR=.next-vN`.
- Shared working tree (Claude and Codex both edit): re-read a file right before editing it, never revert changes you did not make. Do not touch `lib/studio/*`, `components/carousel-workbench.tsx`, `app/api/studio/*`, the DM module, or the content-format system (`lib/formats.ts`, `lib/use-formats.ts`, `components/ui/select.tsx`).
- No login/auth in this app (local). Never read or print `.env*`. Do not change `lib/writing/lint.ts`, `prompts/core/*`, `voice/*`. No invented facts in seeds or fixtures.
- UI rule: never use native browser menus or dialogs (`<select>`, `window.prompt/confirm`). Use `components/ui/select.tsx` (`Select`), `MenuSelect`, `components/ui/dialogs.tsx`.
- `npx tsc --noEmit -p tsconfig.json` and `npx tsx tests/writing-lint.test.ts` after each step. Visual check: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1700,1400 --virtual-time-budget=12000 --screenshot=/tmp/x.png "http://localhost:3001/content/<pieceId>"`, then read the PNG.

## Data model (migration `migration/add-core-idea.js`, additive)
On `pieces` (the core idea belongs to the piece, not to a script version):
- `core_idea jsonb` shape `{ thesis, problem, resolution, beats: [{ name, cues: string[] }], examples: string[], cta_keyword, cta_promise, generatedBy: 'ai'|'user', generatedAt }`
- `core_idea_version int not null default 0` (incremented on every generation AND every user edit)
- `core_idea_updated_at timestamptz`
On `scripts`: `based_on_idea_version int`, and keep existing fields. On `pieces`: `hooks_idea_version int` (idea version the current hooks were generated from) and `hooks_generated_at timestamptz`.
Resolution: the piece already has a `resolution` field (brief). The core idea shows and refines it; the user decides whether to write the refined text back to `piece.resolution` ("Use as resolution" button). Never overwrite a non-empty `piece.resolution` silently.
Migrate any legacy frame data (`scripts.frame`, `scripts.frame_text`, `scripts.output_mode='frame'` rows) into `pieces.core_idea` for the latest one per piece, leave the old columns in place (do not drop).

## Agents
1. **`core-idea`** (new agent, `agentModelBinding` row, same model as the reel writer; prompt file `prompts/agents/core-idea.md`, derived from `prompts/formats/frame.md`). Inputs: title, angle, who, pain, why, resolution, "Your take" notes, linked pillar (thesis, proof directions) and source material. Output JSON (strict schema): thesis (one sentence: the core idea), problem (what the viewer is stuck on, in their terms), resolution (one concrete nameable takeaway), 4 to 8 beats each with 2 to 4 cue fragments (under 10 words, concrete, the main ideas and the specific steps/examples that come FROM the inputs), optional examples, cta_keyword and cta_promise. It is ideation, not wording: no full sentences, no hook, no framework beat names, no CTA sentence. Rules: ICP test from `prompts/core/brand.md`, honesty and OPINION_DNA (never invent numbers, results, client stories), read `prompts/core/honesty.md`. Load brand + honesty + OPINION_DNA + its own prompt, NOT the full voice/blacklist stack. Add an optional `instruction` input ("make it more contrarian", "focus on the mistake") for regeneration, and `keepBeats` (indices Gabriel locked) so a regeneration keeps the beats he already likes.
2. **Hooks + CTA**: reuse the existing hook system (`lib/writing/hooks.ts` `fillHookTemplate`, `prompts/agents/hook-filler.md`, hook-engine for piece with no linked templates). New input: the full core idea (thesis, problem, resolution, beats) in the PIECE context. CTA: if a CTA is already chosen on the piece keep it, else propose keyword + promise from the core idea (`buildCta` shape `Comment "KEYWORD" and I'll send you the exact <promise>`), save on the piece (`ctaText`, and `ctaId` only if an existing CTA matches). Do not change hook quality rules.
3. **Script**: existing `runWritingPipeline` with these changes only: (a) if `pieces.core_idea` exists, pass it as the primary "what to say" block in the writer user prompt (above notes), the framework still shapes the order and beat names, the script must cover every beat of the core idea and land its resolution; (b) it must NOT generate or store a frame any more; (c) if hooks already exist on the piece (`piece_hooks`/`hookCandidatesJson`) it uses them as today, if none exist it generates them as a fallback (current behavior) so the old one-click flow still works; (d) record `based_on_idea_version` on the new script; (e) the reviewer gets the core idea and checks the script covered its beats (add one semantic check `core_idea_covered` to `prompts/agents/script-reviewer.md` and `lib/writing/review.ts`).

## API
- `POST /api/agents/generate-core-idea` `{ pieceId, instruction?, keepBeats? }` returns the core idea, saves it, bumps `core_idea_version`.
- `PATCH /api/pieces/[id]/core-idea` saves user edits (structured JSON), bumps the version, sets `generatedBy:'user'` on edited parts (track `editedByUser`).
- `POST /api/agents/generate-hooks` `{ pieceId }` (hooks + CTA, uses and saves per the above, sets `hooks_idea_version`).
- `POST /api/agents/generate-script` unchanged contract; no `outputMode`.
- Each endpoint runs independently and returns clear errors; none triggers another stage.

## UI (`components/script-studio.tsx` and the piece page `app/contenu/[id]/page.tsx`; Codex may be editing these, re-read first)
Replace the old "Script workspace" with THREE stacked steps, numbered, each a card with its own state label (Not generated / Generated / Edited by you / Out of date), its own Generate or Regenerate button, and a collapse toggle. Order top to bottom:
1. **Core idea** (the former talking frame). Structured editor: thesis line, problem, resolution (with "Use as resolution" to write back to the piece), then beats: a header input and an editable bullet list per beat (add, delete, reorder bullets and beats), examples list. Autosave with the Saving/Saved indicator pattern used in `components/production-goals-settings.tsx` `GoalInput`. "Generate core idea" first; afterwards "Regenerate" with an optional instruction box and per-beat lock so he keeps what he likes, plus "Add more ideas" (append beats). Copy button and word/bullet count.
2. **Hooks + CTA**. Keeps the existing 3 hook slots and CTA picker, plus a "Generate hooks + CTA" button that uses the core idea. Shows "Based on core idea v3" and an Out-of-date badge when the idea changed after the hooks were generated. Hook preview stays.
3. **Script**. The current script editor with framework picker, writing agent, model, and its own "Generate script" button. Shows "Based on core idea v3 / hooks" and Out-of-date when the idea changed since. The script is allowed to exist without any of the previous stages (fallback), but the card nudges: "Tip: generate the core idea first".
Staleness is informational only: never regenerate anything automatically, never block a button because something is out of date. Remove the Full script / Talking frame toggle and every `outputMode` leftover.
Other surfaces: `components/production-pipeline.tsx` peek panel shows the core idea bullets above the script; Shoot mode (`app/production/shoot`) gets a "Core idea | Script" toggle so he can shoot from the bullets; the piece header shows small step chips (Idea, Hooks, CTA, Script) that are filled when that stage exists, so "idea + hooks + CTA, no script" is visibly a valid state.

## Verification (real runs, report output)
- On 2 real pieces (one with notes, one without): generate the core idea alone (no hooks/script rows created), edit a bullet and the resolution, reload, edits persist; then "Generate hooks + CTA" alone (idea and script untouched, hooks reflect the edited idea); then "Generate script" alone (covers every beat, resolution landed, `based_on_idea_version` set); edit the idea afterwards and confirm hooks and script show Out of date and nothing regenerates by itself.
- Fallbacks: script from a piece with no core idea and no hooks still works exactly as before.
- Cue quality: fragments under 10 words, 4 to 8 beats, nothing not present in the inputs. Show one core idea verbatim.
- Legacy: a piece with an old frame row shows it as its core idea; no crash on pieces with nothing.
- Headless-Chrome screenshot of a piece page with the three stacked steps.
- Final report: files changed, what ran live, what is deferred.
