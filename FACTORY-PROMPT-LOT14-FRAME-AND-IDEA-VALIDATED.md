# LOT 14: Script AND talking frame always produced together + new status "Idea validated"

Standalone prompt. Two independent changes in The Factory (`~/la-forge-projects/the-factory`). Do them in the order below, report after each in under 10 lines, and verify with real runs (not just typecheck).

## Hard rules
- Schema changes only through idempotent `migration/*.js` (pattern: `migration/add-script-output-mode.js`, `migration/replace-piece-statuses.js`) then `npx prisma generate`. Never `prisma db push`. No destructive migrations, no deleting rows or files without asking Gabriel. Register new tables (none expected here) in `db/factory-tables.json`; never touch `nerve_*`.
- After every `prisma generate` kill EVERY `next dev` process (`ps aux | grep next`, kill all PIDs, confirm `lsof -i :3001` is empty) and restart on a fresh `NEXT_DIST_DIR=.next-vN`. A stale process keeps the old Prisma client and throws `Unknown argument` errors.
- Shared working tree (Claude and Codex both edit). Re-read a file right before editing it, never revert changes you did not make. Do not touch `lib/studio/*`, `components/carousel-workbench.tsx`, `app/api/studio/*` (carousel studio, finished) or the DM automation module.
- App has NO login (Gabriel removed password auth, it is local). Do not re-add middleware or auth.
- Never read or print `.env*` files. Do not change voice/lint rules in `lib/writing/lint.ts`, `prompts/core/*`, `voice/*` (reel quality work is separate). No invented facts in any seed or fixture.
- Run `npx tsc --noEmit -p tsconfig.json` and `npx tsx tests/writing-lint.test.ts` after each part. Visual check tip: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1700,1000 --virtual-time-budget=9000 --screenshot=/tmp/x.png "http://localhost:3001/<path>"` then read the PNG.

---
# PART 1: SUPERSEDED by FACTORY-PROMPT-LOT15-STAGED-IDEATION.md (do not build this part; the talking frame becomes an independent "Core idea" stage with its own agent and button). Kept below for history only.

# PART 1: the talking frame must always exist next to the script

## What Gabriel wants
Every piece gets BOTH outputs, always, from one click: (1) the written script, (2) a bullet frame ("talking frame"): a few bullet points that frame his answer so he can just talk to camera. If he does not like the script he uses the bullets. The frame must be visible next to the script at all times, not hidden behind a mode.

## What is wrong today (verified in code)
- `components/script-studio.tsx` has a "Full script / Talking frame" toggle (`outputMode` state, chips around line 555) that only chooses what the NEXT generation produces. Clicking "Talking frame" does not show anything: the studio only ever displays `latest?.body` (`app/contenu/[id]/page.tsx` ~line 227-239 passes `initialScript={latest?.body}` and `initialOutputMode={latest?.outputMode}`), a separate frame is a separate `Script` row with `outputMode='frame'` that is only visible if it happens to be the newest version.
- `lib/writing/pipeline.ts` (`runWritingPipeline`): frame mode (`outputMode === 'frame'`, lines ~81-115) is an independent writer call that skips lint/editor/review and only moves `idea -> writing`. Script mode never produces a frame.
- Frame prompt: `prompts/formats/frame.md` (already returns `beats[{name,cues[]}]`, `resolution_cue`, `cta_keyword`, `cta_promise`), schema `frameSchema` in `pipeline.ts`.

## Required behavior
1. **One generation = script + frame.** `runWritingPipeline` (and the `POST /api/agents/generate-script` route) always produces both. Keep the existing script path exactly as it is (writer, lint, editor passes, reviewer, save, status transition). Then build the frame:
   - Preferred design: the frame is derived from the FINAL script body (after editor/review) by a small extractor call: "turn this script into 4 to 8 beats with 2 to 4 concrete cue fragments each (under 10 words), the main ideas and the specific steps/examples that are IN the script, plus the resolution cue". It stays consistent with the script, costs little, and uses the same piece inputs (angle, who, pain, resolution, Gabriel's notes) as context. Reuse `prompts/formats/frame.md` rules and `frameSchema`; use a dedicated agent name `talking-frame` with an `agentModelBinding` row (same model as the reel writer, create it in the migration or a seed step). No invented facts, numbers or results in cues (honesty rules apply).
   - If the script step fails, still generate the frame from the piece inputs alone (current independent frame prompt) and return both a script error and the frame. Never lose the frame because the script failed, and never fail the script because the frame failed (report `frameError`).
2. **Storage.** Additive column on `scripts`: `frame jsonb` (shape `{ beats: [{ name, cues[] }], resolution_cue, cta_keyword, cta_promise, generatedFrom: 'script'|'inputs', editedByUser: boolean }`) and `frame_text text` (the rendered bullet text that Gabriel edits). Same `Script` row/version as the script, so they always travel together, versions and history stay aligned. Keep the old `output_mode` column for legacy rows. Legacy rows with `outputMode='frame'` (a few exist from testing) must still display: show them in the frame panel when they are the latest, and never crash.
3. **Display (replace the toggle).** In `components/script-studio.tsx` remove the Full script / Talking frame chips and the `outputMode` request param. Show two always-present panels in the same section, side by side on wide screens and as two tabs ("Script" | "Talking frame") on narrow ones:
   - Script: current editor, unchanged.
   - Talking frame: bullet cues grouped under beat headers, then a "LAND THIS" line with the resolution cue, then the CTA cue. Editable text (autosave to `frame_text` through the existing script PATCH route, extend `PATCH /api/scripts/[id]` to accept `frameText`), word/bullet count, copy button, "Rebuild bullets from this script" button (new `POST /api/agents/generate-frame` taking `pieceId` or `scriptId`, regenerates only the frame from the CURRENT (possibly hand-edited) script body, new frame saved on the same Script row).
   - If a piece has a script but no frame (all existing pieces): the panel shows "No bullets yet" and a one-click "Generate bullets from this script" (calls the same endpoint). Do not auto-spend LLM calls on page load.
   - The generate button label becomes "Generate script + talking frame". Toasts mention both. The hook preview above the editor stays.
4. **Other surfaces.** `components/production-pipeline.tsx` peek panel ("Latest script"): add a "Talking frame" block under the script. Shoot mode (`app/production/shoot`): add a toggle "Script | Talking frame" on the teleprompter so he can shoot from the bullets. Pipeline list/kanban card word count stays the script's.
5. **Remove dead paths.** Drop `outputMode` handling from `generate-script/route.ts`, `WritingPipelineInput`, `buildWriterSystemPrompt` (keep the frame prompt file, it is now used by the extractor). Keep `frameSchema` for the new structure. Do not leave an unused toggle state.

## Verification (run it, report real output)
- Generate on 2 real pieces (one with notes, one without): the response and DB show ONE Script row with `body` AND `frame` + `frame_text`; reload the page: both panels still show; editing a bullet autosaves and survives reload; "Rebuild bullets" after editing the script body produces bullets that match the edited body.
- Cues are fragments (no full sentences), 4 to 8 beats, each cue under 10 words, the resolution line present, no number/result that is not in the piece or script. Report beat/cue counts and show one frame verbatim.
- Failure paths: force a script failure (e.g. missing hook) and confirm the frame still returns plus `scriptError`; force a frame failure and confirm the script is saved with `frameError`.
- Headless-Chrome screenshot of a piece page showing both panels.

---
# PART 2: new status "Idea validated"

## What Gabriel wants
`Idea` stays the starting point of every piece (835 ideas today, most are raw). He needs a second status, `Idea validated`, meaning: "I chose this idea, everything is validated, it can go into production". It is a human decision. He must be able to see only his validated ideas.

## Required behavior
1. **Order.** `idea -> idea_validated -> writing -> scripted -> script_approved -> ready_to_shoot -> shot -> ready_to_edit -> editing -> ready_to_post -> posted`. Label "Idea validated". Existing pieces keep their status; do NOT auto-promote anything.
2. **Enum.** New migration `migration/add-idea-validated-status.js`: `ALTER TYPE "PieceStatus" ADD VALUE IF NOT EXISTS 'idea_validated'` (follow `migration/replace-piece-statuses.js`, outside any transaction), add the value to `enum PieceStatus` in `prisma/schema.prisma`, `prisma generate`, restart per the hard rules. Run the migration twice to prove idempotency.
3. **Every place statuses are enumerated must be updated together** (found with grep for `script_approved`): `lib/validation.ts` (`statuses`), `lib/piece-transitions.ts` (`statusOrder`, `legacyStatusPosition`), `lib/production-kpi.ts` (buckets), `components/production-pipeline.tsx` (`statuses`, `labels`, `statusColors`, `quickCreateStatuses`, kanban columns, `allowedStatuses`), `components/production-dashboard.tsx`, `components/workflow-progress.tsx` (`contentWorkflowIndex`, labels, next-action messages) and `components/next-action-card`, `components/piece-controls.tsx`, `app/contenu/[id]/page.tsx`, `app/api/production/route.ts` (`defaultStatuses`), `components/pillar-graph.tsx`, `components/creator-content-list.tsx`, `app/api/competitors/[id]/content/route.ts`. Add a test `tests/status-sync.test.ts` that fails if any of these constant lists disagree about the set/order of statuses.
4. **Transition rules** in `lib/piece-transitions.ts`: moving into `idea_validated` is human-only (like `script_approved` and `posted`: agents get a 403 "requires human approval"). Humans can move freely as today. Automated writers keep their strict one-step rule, with ONE explicit exception documented in a comment: the writing pipeline may move `idea -> writing` or `idea_validated -> writing` when it generates, so generating a script from a raw idea still works without forcing validation first (Gabriel may want to test a script before validating). Check `lib/writing/pipeline.ts` (`transitionPiece(... 'writing')` calls, in both script and frame paths) and the waterfall/idea-creation code so new pieces still start as `idea`.
5. **Validate action.** A visible "Validate idea" action: on the piece page (`NextActionCard` for a piece in `idea`, plus `PieceControls` status menu), on the kanban card menu, and a multi-select bulk "Validate selected" in the pipeline LIST view and in the ideas list pages (`/ideas`, `/idees`, check which exist and what they show). Show a small "Validated" badge on validated pieces wherever ideas are listed, and add an "Idea validated" filter chip in the pipeline status filter and in the ideas lists. "Un-validate" (back to `idea`) is allowed for humans.
6. **Pipeline board and KPI tiles.** Kanban gets an "Idea validated" column right after "Idea". `lib/production-kpi.ts` `BUCKETS` become 6: Idea (yellow `#D9B33C`), Idea validated (lime/gold `#B7C23C`), Writing / Scripted (amber `#D9A23C`, statuses writing, scripted, script_approved), Ready to shoot (orange), Shot / Editing (blue), Ready to post / Posted (green). Update `components/production-kpi-bar.tsx` and its CSS in `app/production.css` (`.kpi-bar-tiles` grid to 6 columns, responsive 3 and 2 columns), `app/api/production/kpi/route.ts` needs no logic change if it uses `BUCKETS`. Dashboard tiles and "Status x platform" matrix get the new row.
7. **Counts must match the board.** Idea column count and tile backlog numbers must agree with the board after the change (the tiles show week-planned count plus "+N not planned yet"). Do not change that tile semantic here.

## Verification
- `ALTER TYPE` migration runs twice with no error; `prisma generate`; clean restart.
- Via API/UI: a raw idea -> "Validate idea" -> appears in the "Idea validated" column and filter, count in the board header updates; agent transition to `idea_validated` is refused (403), human transition works; generating a script from an `idea_validated` piece lands it in `scripted`; generating from a raw `idea` still works.
- Bulk validate 3 ideas in the list view works and the idea lists show the badge.
- `tests/status-sync.test.ts` passes; headless-Chrome screenshots of the pipeline board (new column), the KPI tiles (6) and the piece page.
- Final report: files changed, what was verified live, and anything deferred.
