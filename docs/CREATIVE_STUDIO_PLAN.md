# The Factory: documentary content studio

Status: proposed implementation plan. No application or database changes are included in this document.

## Product direction

Make The Factory a calm place to capture real thinking, develop useful stories, produce in batches, and learn from published work. Build on the existing pillars, pieces, writing pipeline, graph, assets, and production workflow.

The creative loop is: capture → develop → write or outline → record → edit → publish → observe → develop the next piece.

Pillars remain concepts. Pieces retain their own platform, format, production status, notes, scripts, and publication history. A raw recording can inform multiple pieces without duplicating or changing its source.

## Visual direction

Interpretation of Gabriel's supplied screenshots: natural environments, tactile workspaces, warm skin tones against deep green or blue shadows, restrained editorial type, and real footage. These inform atmosphere; creators' copy, identities, commercial claims, and branded layouts are not templates for this product.

Reference link: https://www.timetobuild.live/ . Its page content was inspected; the supplied screenshots are the main visual evidence. No claim is made to have inspected the site's animations.

Working direction: a quiet editing room that feels personal and creative. Daily work stays readable and fast.

### Initial design tokens to prototype

| Role | Proposed value | Use |
| --- | --- | --- |
| Canvas | #080A09 | Main background |
| Surface | #121715 | Writing and work surfaces |
| Raised surface | #1B2320 | Menus, selected panels |
| Forest | #284C40 | Restrained selected backgrounds |
| Deep teal | #173A40 | Creative workspace depth |
| Accent | #8AB6A3 | Focus, primary action emphasis |
| Text | #ECEDE7 | Warm white reading text |
| Secondary text | #A5ADA8 | Readable supporting text |

Final token combinations must pass contrast checks. Dark green is a surface colour, not small text on black. Preserve platform colours as small identification marks, reduce large saturated platform fills. Keep explicit status labels alongside colour.

Typography proposal: a self-hosted humanist sans such as Manrope for navigation, controls, and script reading; a restrained editorial serif such as Newsreader for occasional studio headings. Verify font files and licensing before installation. Test both with real long titles and scripts; two families maximum. Use 16–18px script text, comfortable line height, and roughly 65–75 characters per line. Avoid decorative all-caps labels and tiny metadata.

Keep Lucide icons, one stroke treatment, labels on important actions. Use glass selectively for floating controls and drawers, with an opaque fallback. Main writing surfaces remain visually stable. Warmth comes from saved work, familiar footage, and comfortable spacing.

Motion: short control feedback around 120–180ms, drawer transitions around 200–280ms, graph focus zoom around 350–500ms. Preserve spatial continuity when opening a cluster or content preview. No perpetual decorative movement. Reduced-motion settings remove zoom and drift. Drawers own their scroll and contain overscroll; closing restores focus and the previous position.

## Workspace structure

Navigation: Studio, Pillars, Content, Production, Library, Calendar, Insights. Keep Scraping accessible in its existing research area and Settings secondary. Preserve canonical URLs and existing workflows as navigation evolves.

Studio home: resume the last piece, quickly capture a thought, and see a short working queue. A small selection of recent footage can give the space personality. Operational totals belong in Production and Insights.

Content page: editable title, pillar link, platform/format, current status, and one relevant primary action. Replace the sprawling page with Writing, Creative, Production, Publishing, and Performance views. Keep notes reachable throughout. Show a compact current-stage control with the complete progression on demand; no wrapped ten-stage rail.

Writing layout: a broad central script or outline, optional source drawer, and small contextual controls. Creative layout: script beats alongside footage and shot suggestions. Production layout: checklist, preview, timestamped notes, and version history. Batch mode adds a narrow queue without changing the editor itself.

## Implementation sequence

### Phase 0: establish the baseline and design the studio

- Audit existing routes, models, status mappings, prompt assembly, and integrations. A schema field is not proof of a working integration.
- Resolve outdated repository vocabulary against the accepted real-Pillar model before implementing migrations.
- Document current behavior for creating a piece under a pillar, editing titles, linking manual/library hooks and CTAs, status transitions, and archive actions.
- Create PRODUCT.md and DESIGN.md from this approved direction during implementation, with a scoped design specification for the studio.
- Produce a reviewable content-studio prototype using real content: Writing, Creative, and a batch editing state. Validate desktop and narrow layouts before applying styles globally.
- Isolate development and build output or stop development during builds; the previous shared-cache collision must not recur.

Acceptance: a saved visual direction and a usable prototype; existing data and navigation remain intact.

### Phase 1: raw thinking and natural writing

- Add My raw take: text, uploaded audio/video, recorded voice note where supported, and links. Capture can begin unattached, then link to a pillar or piece.
- Keep original media and transcript. Extract observations, actions, friction, opinion, concrete examples, and potential visuals into an editable brief with source references.
- Add delivery modes: Talking it through, Build diary, Walkthrough, Story / retrospective, Structured teaching. Delivery is independent of platform/format.
- Generate either a full script or talking points. Preserve meaningful personal wording and context; do not simulate authenticity with arbitrary filler or invented anecdotes.
- Split universal writing rules from mode-specific structure. Numbered steps, equal beat lengths, failure beats, and rehooks cease to be mandatory across all modes.
- Preserve selected manual hooks and CTAs. Check each hook against the body's opening. Permit a useful ending or discussion CTA when a resource CTA is inappropriate; update CTA lint deliberately for each mode.
- Keep current honesty rules, blacklist, source samples, logging, and budget guard. Missing story material produces an actionable recording suggestion.
- Extend waterfall proposals with delivery mode and suggested source material or demonstration. Proposal text never becomes evidence of something Gabriel did.

Acceptance: review the same grounded brief in three delivery modes; they differ in structure while preserving facts. Manual wording survives. Existing writing regressions pass, and a read-aloud review checks naturalness beyond lint.

### Phase 2: creative planning and reusable footage

- Build Library on existing Asset/Take concepts. Extend for reusable asset-to-piece links, Drive identity, preview, duration, orientation, description, tags, usage history, and permission/availability state.
- Add shot suggestions attached to script beats: purpose, framing, movement, screen action, text/animation suggestion, and existing footage match or Needs recording.
- Match against actual catalogued assets. Distinguish a descriptive match from verified visual understanding; never claim to have watched inaccessible footage.
- Offer timestamped shot notes, reference images/links, and a concise shot list. Keep directions out of spoken scripts.
- YouTube gets research documents, narrative sections, title options, and thumbnail concepts. Thumbnail image generation is a separate optional action.
- Support local file references and Drive references; a local path must show unavailable on other devices rather than pretending to be uploaded.

Acceptance: a piece can reuse an existing B-roll clip and request a new shot; each suggestion explains its purpose. Editing source text marks affected suggestions for review.

### Phase 3: production and batch work

- Reuse Task, TaskTemplate, Batch, ShootSession, and EditJob after checking their live behavior.
- Use the agreed labels: Idea, Writing, Scripted, Script approved, Ready to shoot, Shot, Ready to edit, Editing, Ready to post, Posted. Map stored legacy values explicitly without losing history.
- Template checklists by format and stage: rough cut, review, colour, audio, captions, export, publishing checks. Allow per-piece additions and notes.
- Add saved queues by platform, stage, and batch. Instagram + Editing opens a sequence of pieces in the same workspace with next/previous navigation.
- Persist notes, checklist completion, selected version, and queue position. Show save errors and retry without discarding edits.
- Keep script approval and publishing under human control; checklist completion alone does not publish or silently advance a piece.

Acceptance: work through three pieces in a batch, leave and return, and retain all progress and notes. Non-video formats have appropriate tasks.

### Phase 4: Drive and resources

- Add an authenticated Drive connection with explicit folder selection and visible connection state. Verify provider permissions during implementation.
- Allow link-existing or create-folder per piece, using the content ID for stable identity. Suggested folders: Sources, Footage, Edit, Exports, Thumbnails, Resources.
- Store provider IDs and links, not expiring download URLs as permanent identity. Renaming a piece must not duplicate its folder. Retrying creation/upload must be idempotent.
- Support upload progress, failures, reconnect, and opening in Drive. Existing external files are not deleted when a content record is archived.
- Add Create resource from this content: use approved script or actual transcript; propose the useful deliverable; draft with Claude through the logged model abstraction; allow editing and approval; export and link to CTA.
- Verify Claude credentials and model binding first. If unavailable, clearly report it rather than silently switching providers. Resource versions carry their source script/transcript version.
- Resource delivery automation is a separate integration from creating the resource. Initially record its link and readiness; do not claim keyword comments trigger delivery until wired and tested.

Acceptance: repeated requests create one folder, uploads recover, an approved resource is linked, and publishing shows an unresolved promised resource.

### Phase 5: publication, calendar, and social overview

- Build on existing planned dates, post records, URLs, and outcomes. Separate the content asset from each publication, including reposts and hook variants.
- Provide manual post linking and metric import first, then enable supported account integrations incrementally after checking current API access and permissions.
- Calendar filters by platform and displays scheduled, ready, overdue, and posted work. Store timezone explicitly. Rescheduling is not publishing.
- Track weekly volume targets against planned and actually posted counts per platform, without double counting.
- Store metric snapshots with observation time, post age, source, and freshness. Missing data displays unavailable, not zero.
- Show per-platform performance first; label any cross-platform totals carefully because metric definitions differ.

Acceptance: changing a date updates calendar and content page consistently; a post remains linked to its source piece; stale/failed integrations remain visible.

### Phase 6: useful performance learning

- Attach the final spoken transcript and published version. Analyse the actual output, not only the original draft.
- Report views, likes, comments, saves, shares, retention where available, resource requests, and measurable conversions. State denominators for every rate.
- Compare similar platform, format, post age, and objective. Use minimum sample thresholds and avoid conclusions from a handful of views.
- Separate observable findings, plausible explanations, and experiments. Transcript-only analysis cannot establish why an edit or distribution pattern succeeded.
- Suggest follow-up angles, resource variants, or a new opening. Create a linked draft when accepted; never overwrite or republish the original automatically.
- Keep creative learnings human-reviewable before adding them to future writing context.

Acceptance: one report traces its claims to metrics/source material, states missing evidence, and proposes a specific test. Reuse thresholds are configurable and interpreted in context.

## Engineering and rollout constraints

Use additive, idempotent migration scripts and existing models where appropriate. Preserve content IDs, pillar links, scripts, assets, and history. Do not rebuild production from scratch or add pillar statuses. Respect the Factory database boundary. Avoid a separate proof-bank subsystem.

Long jobs need durable job state, retry, cancellation where feasible, and visible progress. Use the existing jobs infrastructure if suitable. AI calls retain logs and budget controls. Prevent duplicates on retries and concurrent clicks.

Roll out by surface: studio prototype → content studio → production → library/calendar → remaining lists and insights. Preserve list-first pillars, collapsible platform content groups, and graph navigation. Keep platform colours as identifiers within the quieter palette.

Verification per phase: relevant unit/integration checks, production build and boundary check when code changes, browser checks with real content and keyboard navigation, narrow viewport, save failures, and reduced motion. Use mocks for destructive integration tests and explicitly labelled recoverable test records for live checks.

## First deliverable

Phase 0 plus the smallest complete Phase 1 flow: open an existing piece, add a raw take, select Talking it through, generate talking points or script, edit, save, and return later. Deliver this inside the new studio visual language before expanding the rest of the application.

Do not assign a fixed delivery date before the integration audit. Drive authorization, media transcription, Claude access, and platform metrics access are external dependencies; manual links/imports keep the core workflow usable while they are connected.
