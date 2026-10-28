# Creative Studio implementation tracker

## Active
- [x] Phase 0 baseline audit and shared cinematic design foundation
- [x] Phase 1 first usable slice: raw-take capture, per-piece delivery mode, writing-pipeline consumption
- [ ] Phase 1 remaining: full/talking-point outputs, richer source capture, revise/reload UX and mode-specific browser tests
- [ ] Phase 2 creative planning and reusable footage
- [x] Phase 3 first usable slice: per-piece production checklist with idempotent setup, saved task states, and explicit no-auto-publish behavior
- [x] Main content-page status control: all ten canonical stages selectable, with manual transitions saved to history
- [ ] Phase 3 remaining: stage-specific templates, task notes, saved queues, and true multi-piece batch workspace
- [ ] Phase 4 Drive and resource creation
- [ ] Phase 5 calendar, publishing, and social overview
- [ ] Phase 6 performance learning
- [x] Integration and browser verification (responsive layout geometry and live route/load checks; feature-flow coverage remains open)

## Baseline notes
- Instructions and full plan reviewed on 2026-10-27.
- Existing uncommitted changes are present in global CSS, pillar page/graph, writing prompt/lint, pillar title editor, and voice assets. Preserve them.
- Existing `Piece`, `Task`, `TaskTemplate`, `Asset`, `Take`, `EditJob`, `Post`, `PostMetric`, `PieceOutcome`, `Note`, and `ContentLink` models provide partial foundations; inspect routes and runtime behavior before extending.
- Need inspect credentials and actual Drive/social provider availability before claiming integrations.
- The rollout has since added one additive migration (`pieces.delivery_mode`); it ran and Prisma Client was regenerated. No data reset or destructive migration was used.

## Shipped slice — 2026-10-27
- Added `/studio` and a Cockpit navigation entry. The page loads existing idea pieces, lets the user choose a delivery mode, capture a raw take, save it as a piece note, and open the piece/script workspace.
- The selected delivery mode is saved to the existing `Piece.archetype` field. Writing generation now includes the mode direction and the latest 12 idea notes (up to 8,000 characters) as primary notes/raw-take context. The writer is explicitly told not to invent events.
- Corrected the storage choice before shipping: delivery mode now has its own nullable `pieces.delivery_mode` column, added with `migration/add-piece-delivery-mode.js`; `archetype` is preserved. Migration ran successfully and Prisma Client was regenerated. Existing pieces were not rewritten.
- Added an on-demand editing checklist to every piece page using existing `Task` records. Setup is repeatable (only missing template task titles are inserted); completion toggles persist through a piece-scoped API. It does not advance status or publish.
- Updated the content page's status control from “next stage only” to the complete ten-stage pipeline. Manual changes use the existing transition endpoint and are recorded in status history; automated writing remains sequential. The script-approval, ready-to-post readiness, and human-only posted gates remain enforced. The server-rendered progress bar and status label refresh after a change.
- Added responsive Studio-specific styling with muted forest/teal surfaces, keyboard-focus-visible form controls, and reduced-motion handling. Existing global CSS/theme was preserved.
- Replaced the generic app-wide look with a coherent forest/charcoal design system in `app/studio-theme.css`: warm-white/secondary text, restrained glass surfaces, consistent forest accent states, quieter borders, reworked navigation and controls, and focused overrides for major production/workflow surfaces. Existing platform color tokens remain intact.
- Reworked the Studio into a calmer editorial worktable: locally available Manrope/DM Mono typography plus an OS editorial serif stack, larger readable heading, open capture canvas, and a narrow return-to-work list instead of a tile-heavy dashboard. Font delivery does not depend on fetching a new Google font at runtime/build time.
- Added `PRODUCT.md` and `DESIGN.md` to make product principles and visual tokens durable. Mobile at 390px verified via browser geometry: document width equals viewport and capture controls fit their container. Reduced-motion and focus states are explicitly handled.
- Verification: final `npx tsc --noEmit`, `npm run test:writing` (8 voice samples + bad fixture), `npm run db:check-boundary`, `npm run build`, `git diff --check`, and the Impeccable detector passed. `/studio` returned HTTP 200 after server restart. The additive migration ran successfully once; rerun behavior follows `ADD COLUMN IF NOT EXISTS` but was not separately executed.
- Browser automation was attempted per webapp-testing skill, but the Python Playwright package is unavailable in this environment (`ModuleNotFoundError`). A headless Chrome session was used to inspect the real Studio layout at desktop/mobile widths; geometry reports no horizontal overflow at 390px. Full interactive save/reload and navigation coverage remains open.
- Not complete: the remainder of the Creative Studio plan (visual shot planning, asset library, batch production, Drive, resources, calendar, social overview, publishing tracking, performance analysis/reuse, and full browser QA) remains open. No external integrations or metrics are being represented as connected.

## Decisions and blockers
- Continue in dependency order; implement usable manual states wherever provider credentials are unavailable.
- No destructive database operations, external publishing, or outbound messages.
- The build was run without a concurrent dev server; the dev server was restarted afterward and is listening at `http://127.0.0.1:3001`.

## Lot 14 status workflow — 2026-10-29
- [x] Added `idea_validated` after `idea` in the PieceStatus enum through `migration/add-idea-validated-status.js`; migration was run twice successfully and Prisma Client regenerated.
- [x] Human-only validation and un-validation; automated actors receive the existing 403 gate. Writer-start exception remains limited to `idea` or `idea_validated` → `writing`.
- [x] Added status labels/colors and pipeline column/filter/bulk action; six KPI buckets include validated ideas; dashboard status matrix, creator-content status filter/badge, and pillar-graph label updated.
- [x] Ideas list now has the validated filter, visible validated badge, row multi-select, and bulk validate/un-validate actions.
- [x] Corrected legacy transition positions after inserting the new stage and included `posted` in the production API's default pipeline statuses.
- [x] Verification: Prisma migration twice; `npx prisma generate`; `npx tsc --noEmit -p tsconfig.json`; `npx tsx tests/writing-lint.test.ts`; `npx tsx tests/status-sync.test.ts`; `npm run db:check-boundary` all pass. Live browser/API state verification is pending this pass.
- [ ] Lot 14 Part 1 (script + frame together) is explicitly superseded by Lot 15 in the prompt. Do not treat its paired-generation path as the target; the staged Core idea flow remains the intended architecture and needs separate end-to-end UX verification.
- Note: repository-wide `git diff --check` reports a pre-existing blank line at EOF in unrelated `FACTORY-PROMPT-LOT13-CAROUSEL-HIGGSFIELD-STUDIO.md`; that file was not changed here.
