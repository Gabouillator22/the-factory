# FACTORY PROMPT — LOT33 · LYFE REBUILD (architecture + design + fixes)

**This is the single prompt to follow.** It **replaces LOT31 and LOT32** (don't read them; where they disagree with this doc, this doc wins). `FACTORY-PROMPT-LOT30-LIFE-SCREEN.md` stays the reference **only for data specs** it details (training P4, meals P5, shop catalog P6, reminders P8, mission names P9, skills P10, loot P12, campaigns P13). The Game Bible (`migration/data/lifesium-bible.json`) stays the source of truth for numbers.

**Repo state at writing (19/11/2026):**
- `HEAD = 4f34dc3` (nav shell restored).
- Uncommitted: the LOT30 P4 training models in `prisma/schema.prisma` (`LifeExercise`, `LifeWorkout`, …). **Keep them.** Commit them as `wip(lyfe): training schema draft` without a migration run, and build nothing on them until Phase 7.

---

## 0. How to work

**Repo rules (non-negotiable):**
- no `prisma db push` / `prisma migrate`: idempotent Node scripts in `migration/` using `DIRECT_URL`, then a manual schema edit and `npx prisma generate`;
- every new table registered in `db/factory-tables.json`;
- `npm run db:check-boundary` before and after each phase, and never touch `nerve_*`;
- UI text in English;
- `npm run predeploy` before every push.

**Skills to use, and name in each commit:**

| Skill | Use it for |
|---|---|
| `mobile-developer` | PWA, iOS behaviour, offline, push, touch |
| `senior-frontend` | Structure, components, performance budget, accessibility |
| `senior-backend` | Services, ledgers, idempotency, migrations (repo rules override its migration tooling) |
| `gsap-plugins` | All motion (Draggable, Inertia, Flip, SplitText, CustomEase), registered once in `lib/client/gsap.ts` |

**Process:**
- Phases run in order (§8). Each phase ends green: `npx tsc --noEmit`, unit tests, `npm run build`, the Playwright mobile suite, and the bundle budget.
- Commit screenshots at 390 and 1440 for every touched route to `review/lot33/phase-N/`. For Today, also commit a side-by-side with `design-reference/545/home-rings.jpg`.
- Small commits, one concern each. A **formatting-only commit never contains logic.**
- When something isn't specified, follow the principles in §1–§3. Don't invent personal data (prices, targets, deadlines): use the defaults marked *(default)* and list them in the PR notes.

---

## 1. Product principles

**LYFE is a game you play by living a 545-style day.** It has two layers, and every screen belongs to exactly one.

| | DAILY layer | GAME layer |
|---|---|---|
| Screens | Today, ＋ New action, Plan tomorrow, Calendar, Business › Work | Map, Story (campaigns), Shop, Character, celebrations |
| Job | Do and log today's actions in seconds | Give them meaning: missions move, points pile up, things unlock |
| Feel | Calm, fast, one-handed, opened 20×/day | Cinematic, rewarding, explorable |
| Look | Black & white, 3 ring colours, gold points. **No images** | Black & white menus over bright, sunny full-bleed art |

**One loop:**
1. Gabriel does something.
2. It's logged as an **action** (a check on Today or the ＋ sheet).
3. **The engine** awards points/XP, moves missions, updates streaks.
4. The **wallet** grows, which the **shop** spends.
5. The game shows why it matters and sends him back to Today.

**Rules:**
- **Gabriel decides, the AI suggests.** The AI never selects, ticks or classifies on his behalf (§5.4).
- The daily layer shows only: the points chip, streak, Heat dot, the tracked mission strip, `+N ⬢` toasts, and full-screen celebrations.
- The game layer asks for no input beyond a "Do it now" button back to Today.
- Never a modal or sheet that opens without a tap.
- No rivals, anywhere.
- Acquisition first: business acquisition actions always sort first in any list, and builder/tooling time carries the Bible's Tinkerer tax.

---

## 2. Target architecture

### 2.1 Two apps in one repo: separate root layouts

LYFE today is a skin on the Factory desktop app. The root layout mounts `FactoryShell` + `AppChrome` (30-link sidebar, cmdk, chat, framer-motion, HUD, weather, overlays) on every route, and CSS hides parts of it with `.is-lyfe-screen … !important`. That's the root cause of the vanished menu, double logos, overlapping chat, and of `/today` shipping ≈990 KB JS + 448 KB CSS. Fix it with Next **multiple root layouts**:

```
app/
  (lyfe)/
    layout.tsx            <html><body> · next/font Inter (latin) + Anton · tokens.css · <LyfeShell> · PwaRegister · Toaster
    today/  plan/  map/  calendar/
    story/[[...tab]]/  shop/[[...tab]]/  character/[[...tab]]/  business/[[...tab]]/  settings/[[...tab]]/
  (factory)/
    layout.tsx            the current app/layout.tsx moved here unchanged (FactoryShell, AppChrome, globals.css…)
    …every legacy Factory page (ideas, pillars, pieces, scraped, studio, …)
  api/                    unchanged location
  manifest.ts
```

- Move `app/(game)/*` into `app/(lyfe)/`. Move everything else into `app/(factory)/`. URLs don't change.
- Delete `.is-lyfe-screen`, `isLyfeScreen`, `lyfe-mobile.css`, and every LYFE override inside Factory CSS.
- **Nothing in `(lyfe)` may import:** `globals.css`, `black-theme.css`, `gta-layer.css`, `work.css`, `components/factory-shell`, `components/app-chrome`, `components/gta/*`, `framer-motion`, `@tanstack/react-query`, `recharts`, `@tremor/react` or `@fontsource-variable/inter`. Enforce this with an ESLint `no-restricted-imports` override for `app/(lyfe)/**` and `components/lyfe/**`.
- Factory pages stay reachable from **Business › Studio** (a normal link; a full page load between root layouts is fine).
- MapLibre JS and CSS load only inside the map screen (`next/dynamic`, `ssr:false`).

### 2.2 Code layout

```
lib/lifesium/
  engine/            pure domain logic, no I/O: points.ts, missions.ts, streaks.ts, heat.ts, wallet.ts, categories.ts
  services/          I/O: today.ts, actions.ts, shop.ts, character.ts, calendar.ts, business.ts, map.ts, story.ts
                     (server components AND API routes both call these; no business logic in route files)
  vision.ts          verifier/extractor only (§5.4)
components/lyfe/
  shell/             LyfeShell, TopBar, TabBar, Rail, PauseMenu, SectionTabs
  ui/                Button, CheckRow, Chip, Sheet, Tabs, Ring, Counter, Stepper, Scale10, HoldButton,
                     WheelPicker, Carousel, EmptyState, Skeleton, Toast helpers
  charts/            small SVG charts (Line, Bars, Heatmap): no chart library
  today/  capture/  shop/  character/  calendar/  business/  map/  story/  settings/
lib/client/
  gsap.ts  haptics.ts  sound.ts  offline-mutations.ts  use-lyfe-mutation.ts  swr.ts
```

**Code standards:**
- Prettier (`printWidth: 110`) + `format:check` in `predeploy`.
- No file in `(lyfe)` or `components/lyfe` over **250 lines**.
- No line over 140 characters. The current 4,000-char lines in `lifesium-day.tsx` and the 63,744-char line in `lyfe.css` must go.
- TypeScript: no `any` in new code. API inputs validated with **zod** at the route edge.

### 2.3 Data flow

- **Server-first.** Every `(lyfe)` page is a server component that calls `services/*` and passes the result to client components as SWR `fallbackData`. The first HTML contains the data, so there's never a "Loading…" on open. `loading.tsx` skeletons are only for slow sub-tabs (map tiles, photo grids).
- **One read per screen:** `services/today.getToday(day)` returns everything Today needs, including `wallet`, `heat`, `streak`, `tracked`, `upNext`, `list` and `rings`. `/api/lifesium/today` returns the same object for SWR revalidation.
- **One write path:** `lib/client/use-lyfe-mutation.ts`. Every tap that changes data goes through it, and it does these steps in this exact order:
  1. synchronously fires `haptic()` + `sound()` (first line of the handler, before any `await`; iOS drops haptics after an await);
  2. applies the optimistic update to the SWR cache;
  3. sends the request with an `Idempotency-Key` (existing `life_idempotency`), or queues it in IndexedDB when offline;
  4. on success, revalidates and shows the `+N ⬢` toast with Undo;
  5. on error, rolls back + `haptic("warning")` + an inline error.
- **Server writes** go through `services/actions.logAction()` → `engine` → DB in **one transaction** (§2.4). No route awards points on its own.

### 2.4 The two ledgers (core of the game)

1. **`life_actions`**: the one journal of everything done.
   - Columns:
     - `id`, `category`, `subtype`, `title`, `note`;
     - `started_at timestamptz`, `ended_at timestamptz null`, `duration_min int null`, `quantity numeric null`, `unit text null`, `meta jsonb`;
     - links: `capture_id`, `mission_id`, `day_action_id`, `biz_task_id`, `workout_id`, `meal_id`, `calendar_event_id`, `habit_log_id` (all nullable);
     - `source ('check'|'capture'|'auto')`, `points int`, `xp int`, `private bool default false`;
     - `undone_at null`, `idempotency_key unique`, `created_at`, `edited_at`.
   - Every Today check, ＋ entry, business task completion and auto-event writes one row.
2. **`life_wallet_ledger`**: spendable points.
   - Columns: `id`, `delta int`, `reason`, `source_type`, `source_id`, `idempotency_key unique`, `created_at`.
   - Balance = Σ delta, never < 0 for purchases.
   - Opening row: `opening_balance` = 0. Lifetime XP is **not** converted.

**`engine.award(action, context)`** is pure. It returns `{ points, xp, walletDelta, missionProgress[], streakChanges[], heatChange, unlocks[] }` using the Bible rules (streak multipliers, soft cap 450, Tinkerer tax, Heat). `services/actions.logAction` persists all of it atomically.

**`undoAction(id)`** (24h window) writes the reversing rows:
- a negative wallet delta;
- an `xp_reversal` event (add `reverseXp`; `awardXp` stays non-negative);
- mission progress decremented;
- the habit log deleted, `usedFor` cleared, `undone_at` set.

Unit-test the engine exhaustively. It's pure, so this is cheap.

### 2.5 Offline, PWA, performance

- **Service worker:**
  - precaches the `(lyfe)` app shell (static assets versioned by `BUILD_ID`);
  - stale-while-revalidate for `(lyfe)` navigations and `GET /api/lifesium/today`;
  - mutations use the existing IndexedDB queue (`lib/client/offline-mutations.ts`).
  - Opening offline shows the last data + an "Offline · N pending" pill, never `offline.html`.
  - New version → toast "Update ready · Reload". Never auto-reload while a sheet is open.
- **Manifest:**
  - `id: "/"`, `start_url: "/today"`, `display: "standalone"`;
  - shortcuts: Today, New action (`/today?new=1`), Map, Shop.
- **Budget**, enforced by `scripts/check-bundle.js` in `predeploy` (reads the build manifests, gzip sizes, fails the build):

| Route | JS gz | CSS gz |
|---|---|---|
| `/today` | ≤ 180 KB | ≤ 25 KB |
| other `(lyfe)` routes | ≤ 220 KB | ≤ 30 KB |
| `/map` | ≤ 450 KB | ≤ 40 KB |

- **Targets** (Playwright, iPhone 14 WebKit profile, Fast 4G): LCP < 1.5 s on `/today`; check-tap to ring update < 100 ms; warm reopen < 500 ms.

### 2.6 CSS system

- `app/(lyfe)/tokens.css`: tokens + reset only.
- Components use **CSS Modules**. No global class soup, no `!important` (stylelint `declaration-no-important` on LYFE files).
- **z-index tokens only:** `--z-sticky:10`, `--z-tabbar:20`, `--z-sheet:30`, `--z-toast:40`, `--z-overlay:50`.
- **Document scroll.** The body scrolls; there are no nested `overflow:auto` page containers. The top bar is `position:sticky; top:0`. The tab bar is `position:fixed; bottom:0`, and the page bottom padding equals the tab bar height + `env(safe-area-inset-bottom)`. The only exception is the map (a full-screen fixed canvas).
- `100dvh` / `100svh` only; never `100vh`.
- Inputs ≥ **16px** (no iOS zoom), with proper `inputmode`, `enterkeyhint` and `autocomplete`.
- Hover styles only in `@media (hover:hover) and (pointer:fine)`. Touch feedback = `:active { transform: scale(.97) }` + haptic.
- `touch-action: manipulation` on interactive elements. 44×44 minimum for buttons and rows (not inline text links).

### 2.7 Tests

- **Unit:** engine (points, multipliers, cap, tax, Heat, streaks, missions, undo), category mapping, calendar matching, wallet balance, vision sanitizer.
- **API:** idempotency (double POST = one row), zod validation, insufficient balance → 409, incompatible capture target → 422.
- **Playwright mobile:**
  - two projects: `iphone-14` (WebKit) and `pixel-7` (Chromium), plus 1440 desktop;
  - the scenarios listed per screen in §5, plus:
    - no horizontal overflow at 360px on every `(lyfe)` route;
    - tap targets ≥ 44px;
    - no "Loading" text in the first HTML of `/today`;
    - offline check → replay → no duplicates;
    - input focus doesn't zoom (`visualViewport.scale === 1`).
- **Lighthouse mobile** on `/today` in CI: Performance ≥ 90, Accessibility ≥ 95, installable.

---

## 3. Design system

**Colours (the only ones allowed):**

| Token | Value | Use |
|---|---|---|
| `--bg` | #000 | page |
| `--surface` | #0B0B0C | sheets, grouped rows |
| `--line` | rgba(255,255,255,.12) | hairlines |
| `--text` / `--text-2` / `--text-3` | #FFF / #A1A1A6 / #6E6E73 | type |
| `--five` | #FF5A5F coral | Today's 5 ring/numbers, destructive text |
| `--morning` | #B69CFF lavender | Morning ring |
| `--body` | #5EE6A8 mint | Body ring |
| `--gold` | #FFC94D | points, wallet |
| `--new` | #FF7AB8 | "new / unlocked" badges only |

**Rules:**
- Menus, tabs, lists and buttons are black & white.
- Selected item = white fill + black text (pause-menu style).
- The primary button is white with black text.
- No coloured panels, no UI gradients, no yellow CTAs.
- Colour in the game layer comes from **art** (bright golden-hour/daylight photography: Phuket beaches, neon dusk, gym, pool hall), always with a bottom black gradient under white type.
- **100% original:** no GTA/Rockstar logos, fonts, names, characters or screenshots.

**Type:**
- Inter (next/font) for everything:
  - 34/700 hero numbers;
  - 20/650 screen titles;
  - 15/500 rows;
  - 13/500 meta;
  - 11/600 uppercase +.08em for **one** label per screen max.
- Anton uppercase **only** for section names in the pause menu, campaign/mission titles and celebration overlays.
- No monospace kickers.

**Shape and space:**
- Radius: 14px rows/buttons, 22px cards/sheets, 999px pills. Nothing else.
- Spacing scale: 4/8/12/16/24/32.
- Sections separated by 28px + a 13px title, not by bordered cards. Cards only wrap tappable objects (shop item, campaign tile, grouped rows).

**Layout:**
- Phone: max content width 480px, 16px gutters, safe areas.
- ≥1024px: left rail (§4) + main column max 720px + right column 360px (tracked mission, wallet, next reminder; real data only).

**Motion (GSAP only):**
- 150–250ms with `lyfe.out` / `lyfe.spring` eases. Reduced motion → instant (haptics still on).
- No stagger animation on every navigation.
- Rings animate on load and on each check. The counter rolls on points earned.

**Haptics (`lib/client/haptics.ts`):**
- Called synchronously within the gesture.
- On iOS (18+ Safari / installed PWA), use the switch-input trick: a `<label>` wrapping `<input type="checkbox" switch>`, with `label.click()`. `tick` = 1 click, `done` = 2 immediate clicks (no `setTimeout`: timers run outside the gesture).
- Android: `navigator.vibrate`.
- Remove the `prefers-reduced-motion` early return; use a Settings toggle "Haptics" (default on).
- Kit components call haptics internally. Screens never do.

**Sound:** Kenney CC0 set (already chosen), ≤ 30 KB each, preloaded after first interaction, with a Settings toggle.

---

## 4. Navigation

**3 places: TODAY · ＋ · MENU.**

- **Phone:**
  - bottom bar with exactly 3 items: `Today` · a big centre `＋` (opens the New action sheet) · `Menu`;
  - no hamburger, no "WORK ↗", no "Me" list.
- **Menu (pause menu):**
  - full-screen black overlay with 7 sections stacked in Anton 34px: **MAP · STORY · CALENDAR · CHARACTER · SHOP · BUSINESS · SETTINGS**;
  - the selected row is a white bar with black text, and the section's art crossfades dimmed behind it;
  - it remembers the last section;
  - `Esc` closes it on desktop, and arrow keys + Enter move through it.
- **Sections:**
  - each section has a top pill-tab row (black/white), swipeable between tabs (GSAP Draggable + Inertia, snap, haptic tick);
  - each tab is a real URL (`/character/history`), so deep links and back work;
  - back = the top-left chevron or an edge swipe.
- **≥1024px:**
  - a left **rail with 8 entries**: Today + the 7 sections, icon + label, white-on-black selected, collapsible to icons;
  - one logo, in the rail.
- **768–1023px:** the rail collapsed to icons; no bottom bar.

| Section | Tabs | Legacy routes → 308 redirect |
|---|---|---|
| MAP | Map · Places | `/missions/atlas`… |
| STORY | Campaigns · Side Jobs · Completed | `/campaigns`, `/missions` |
| CALENDAR | Day · Week · Planned vs Done | `/calendar`, `/calendrier`, `/agenda` |
| CHARACTER | Stats · Body · History · Properties · Money · Inventory | `/character`, `/body`, `/history`, `/habits`, `/captures`, `/properties`, `/finance` |
| SHOP | Shop · Inventory · Purchases | `/shop` |
| BUSINESS | Work · Pipeline · Clients · Projects · Revenue · Studio ↗ | `/tasks`, `/clients`, `/projects`, `/revenue`, `/alerts` |
| SETTINGS | Program · Notifications · Haptics & sound · Integrations · Agents · All pages | `/settings`, `/alfred`, `/agents` |

- FR duplicates (`galerie`, `idees`, `piliers`, `objectifs`, `contenu`) redirect to their EN Factory routes, and then the duplicate page files are deleted.
- `scripts/check-routes.js` (in predeploy) verifies every `href` in `(lyfe)` resolves to a route or redirect.

**Top bar (every `(lyfe)` screen, sticky):**

```
[rank chip]                          [⬢ 1,240]  [🔥 3]  [● Heat 1]
```

- Tapping the **rank chip** (initial + level ring) opens Character › Stats.
- **⬢ balance** is gold. Tapping it opens the Shop. It rolls up on gains with a floating `+N`.
- Tapping **🔥** opens Character › History (Month).
- The **Heat dot** appears only if Heat ≥ 1 (grey → coral at 3+). Tapping it opens a sheet with the cause and how to cool down.
- On desktop the bar sits at the top of the main column.

---

## 5. Screens

### 5.1 Today (daily layer): three answers only, "how am I doing · what now · what's left"

1. **Date line:** 13px grey, `Thu 19 Nov · Day 3/45`, plus a small `‹ ›` day switcher.
2. **Execution block (545):**
   - left: a 168px stacked ring, 14px strokes, saturated coral/lavender/mint, an 18% same-hue track, and a subtle conic highlight like `home-rings.jpg`;
   - above the ring: `EXECUTION · DAY 3 OF 45` (the screen's only uppercase label) and the big `%`;
   - right: `Today's 5 · 2/5` (coral), `Morning · 3/4` (lavender), `Body · 1/3` (mint). Each one is tappable and opens its sheet.
3. **Up next:** one large row: the next timed action from the plan, else the first unchecked of Today's 5, else the top acquisition task. It has a check button, plus a "Start" button for timed or workout actions.
4. **Today list:** one checkable list, grouped:
   - Morning (collapses to "3/4 habits ›" when done or after 12:00);
   - Today's 5;
   - Business (max 3, acquisition first, "+N in Work ›");
   - Meals ("2/4 ›");
   - Evening (Aura, Plan tomorrow from 18:00, "Turn on reminders ›" if push is off, max once a week).
   - Each row: check, title, meta (time · campaign dot · `+20 ⬢` · 📷 count chip if a photo exists). Swipe left to skip or reassign.
5. **Tracked mission strip:** `EMPIRE · Ten Thousand Doors · 1,240/10,000 · on pace`. Hidden if nothing is tracked.

**Removed from Today:**
- the week strip, the proof photo grid and the 30-day charts → Character › History;
- **Rivals** → deleted everywhere (component, API fields, CSS, `components/gta/hud.tsx` rival HUD, agent prompt references). `grep -ri rival app/(lyfe) components/lyfe lib/lifesium/services` = 0;
- the Alfred box → only inside the Today's 5 sheet ("Suggest with Alfred");
- the auto "Set up your day" sheet → deleted. First run only: an inline row "Set up your program ›" linking to Settings › Program;
- the daily "who are you becoming?" question → removed (directions are edited in Settings);
- the filler context panel and the floating chat bubble → gone.

**Acceptance:** at 390×844, the execution block + Up next are above the fold, and the page through the first 4 list rows is ≤ 1.5 screens tall.

**Tests:**
- a tap check updates the ring and balance optimistically;
- undo from the toast reverts both;
- no sheet is open on load;
- no rival text.

### 5.2 ＋ New action (daily layer): Gabriel decides, the AI only hints

It's a bottom sheet (kit `Sheet`: drag to dismiss, above the keyboard via `visualViewport`, focus trap), saved in < 10 s.

```
[ photo · optional ]                                  (vision runs in background if a photo is attached)
CATEGORY  ← horizontal snap carousel, last used first
 (Social) (Work) (Gym) (Wellness) (Food) (Learning) (Content) (Errands) (Other)
             ╰ AI hint: dashed outline + "AI" tag, never selected
SUB-TYPE  (appears after a category is picked, optional)
FIELDS    1–3 fields depending on sub-type
WHAT WAS IT?  [ Dinner date at Kata Rocks ]   ← Gabriel's words = the title
TIME      Today · 19:42 ✎        (now, or the photo's EXIF time; tap → wheel picker; start→end for durations)
COUNTS FOR (Ten Thousand Doors) (Iron Hour)   ← unticked chips, after a category is chosen
[ Save ]
```

**Categories → sub-types → fields** (seeded in `engine/categories.ts`, editable later in Settings):

| Category | Sub-types | Extra fields |
|---|---|---|
| Social | date, friends, networking, family | who/where (optional) |
| Work | outreach, call, deep work, value asset, admin | outreach: channel + DM count · call: prospect/client picker + outcome · deep work: project + duration · value asset: title + link |
| Gym | push, pull, legs, muay thai, cardio, swim | type, duration, intensity satisfaction 1–10 |
| Wellness | sauna/spa, sleep, sun, meditation, Aura | duration (Aura: held/reset) |
| Food | planned meal, off-plan, cheat | which planned meal |
| Learning | English, Thai, editing, reading | duration |
| Content | filmed, edited, video posted | platform, link (dedup with Factory pieces) |
| Errands | shopping, expense, admin | expense: amount + category |
| Other | — | — |

**Rules (server-enforced; the client can't bypass them):**
1. There's no "Auto". Saving without a category → stored as `other`/"Photo", no reward, fixable later from History.
2. **The category is always Gabriel's tap.** The AI's guess is stored as `analysis.ai_category` + confidence and used only for the dashed hint (shown only if ≥ 0.6). It never moves the selection and never triggers a confirm dialog.
3. **Allowed targets come from code, not AI:** `engine/categories.ts` maps category/sub-type → allowed habit categories, mission kinds and metric keys.
   - Gym → gym/cardio habits + OLYMPIAN workout missions;
   - Work › outreach → `dms_sent`;
   - Work › deep work → deep-work habits + business missions;
   - Social / Wellness › Aura / Other → **no habits**; only missions explicitly tagged for them.
   - The vision call receives only those candidates. The note is used only to **rank** allowed chips.
4. **Nothing is pre-ticked.** One exception: an open planned Today action of the **same sub-type** Gabriel chose may be preselected (it comes from his choice, not the AI).
5. **The note is the title.** The AI's proposed title is only a grey placeholder (tap to accept). An empty note → the sub-type name.
6. **Privacy:** Social › date and Wellness › Aura are `private=true`:
   - hidden from the Calendar Done lane (shown as "Private" if opened);
   - excluded from exports and from all agent/AI context, except the vision check itself.
   - Notifications only say "Aura".
7. `POST /api/lifesium/actions` (zod) → `logAction`. `/captures/:id/apply` rejects targets outside the mapping with 422 "Not compatible with Social".
8. **Undo** for 24h from the toast and from History. History rows also offer "This was wrong → change category" (undo + re-log). This fixes the existing wrong Deep work entry.

**`lib/lifesium/vision.ts` + `prompts/lifesium/agents/vision.md` rewrite:**
- The AI receives the photo, Gabriel's category (if chosen) and the allowed candidates.
- It returns: plausibility `confidence` + `flags`, `ai_category`, `extracted` fields (scale weight, meal estimate, venue type, watch workout data) and a short `title_suggestion`.
- It never proposes items outside the list. When unsure, it suggests nothing.
- `sanitizeVision` must never overwrite the user's category (today the model's `kind` wins over `hintKind`: fix this).

**Tests:**
- place photo + Social › date → no Deep work chip, no habit;
- AI says `work` while Gabriel picked `social` → stored `social`, `ai_category: work`, nothing ticked;
- no `aria-checked=true` before a tap;
- an empty note falls back to the sub-type name;
- `/apply` with an incompatible target → 422;
- undo restores wallet, XP and habit;
- no category → `photo`, 0 points;
- EXIF time overrides now, and a manual edit persists.

### 5.3 Calendar (daily layer)

- **Day / Week:** a time grid. **Planned vs Done:** two lanes:
  - Planned = Google events (`biz_calendar_events` + the existing Google OAuth) + timed actions from `/plan`;
  - Done = `life_actions` at their real times.
- **Matching** (`engine`, pure): an action overlaps an event ±30 min with a compatible category (keyword map: gym→Gym, call→Work›call…) → linked via `calendar_event_id`, drawn as a connector + ✓.
- **States:**
  - planned with no match = **Missed** (coral);
  - done with no event = **Unplanned** (grey);
  - matched but started > 30 min late = **Late** (gold).
- **Day summary:** `Planned 6 · Done 5 · On time 4 · Unplanned 3 · Focus 4h10`. Missed items carry forward into Plan tomorrow.
- Google is read-only by default. Settings toggle "Write logged actions to a LYFE calendar" (off).
- Add `GET /api/integrations/google-calendar/status`. If Google isn't connected, the Planned lane shows LYFE-planned items + a "Connect Google Calendar ›" row.
- Tests: matching fixtures (matched / late / missed / unplanned), private actions hidden.

### 5.4 Shop (game layer): open and full at 0 points

- Seed `life_shop_items` idempotently in the migration: Bible `bank.items` + LOT30 P6 catalog (cheat meal 200, dessert 150, movie, 2h gaming 400, half day off 1000, skip one 250, streak shield 800, loot key 250, cosmetics…).
- Tables: `life_shop_items`, `life_purchases`, `life_inventory` (LOT30 P6 columns) + the wallet ledger (§2.4).
- **Layout:**
  - balance + "earned today";
  - a **Next unlock** bar (cheapest unaffordable item or a pinned goal);
  - category chips (Food · Time off · Fun · Power-ups · Cosmetics);
  - a 2-column grid of item cards (art tile, name, price, state);
  - an item sheet with description, rules, cooldown, and **hold-to-buy 800ms** with a haptic ramp.
  - Tabs: Inventory (active timers) and Purchases (ledger).
- **Every item is visible at 0 points.** Locked state = price + progress `120 / 400 ⬢` + "280 more", with a disabled button and the reason. Never hidden.
- Heat ≥ 3: the grid stays visible and buying is disabled ("Shop locked · Heat 3 · Cool down with 1 perfect day").
- `POST /api/lifesium/shop/purchase`: row lock on the wallet, idempotent.
- Tests:
  - ≥ 10 items with an empty ledger;
  - insufficient balance → 409;
  - a purchase writes −delta and an inventory row;
  - a double tap → one purchase.

### 5.5 Character (game layer)

- **Stats:** rank, level ring, XP 30-day chart, skills hours, badges, streaks.
- **Body:** weight trend + training (built in Phase 7 from LOT30 P4 on the drafted schema).
- **History:**
  - **Day:** date scrubber (the old week strip), that day's ring, done list, points in/out, photos (full-width carousel, tap = fullscreen with what it proved).
  - **Month:** execution heatmap, 30-day chart, points in/out, best streak.
  - **Photos:** a grid of all captures, filterable by category/campaign.
- **Properties:** house, vehicles, gear (`life_assets`; tiers *ask Gabriel*, show an empty state until then).
- **Money:** existing finance/vault data, re-skinned.
- **Inventory:** owned shop items.
- Tests: History Day shows the photos of that day; the "change category" flow works.

### 5.6 Business (daily layer for Work, inside the LYFE shell)

- **Work tab:**
  - an EMPIRE ring (business actions done/planned today) + stats `DMs today 34/50` · `Calls booked 1` · `Value assets 2/50` *(default: confirm with Gabriel)*;
  - Up next = the top acquisition action;
  - task list = CheckRows with points (acquisition +20, delivery +10, builder/tooling 0 + a Tinkerer tax tag `−50 ⬢/h` *(default)*), client tag and due date. Completion writes `life_actions`, moving Ten Thousand Doors / The Fifty.
  - Tasks flagged today also appear in Today's Business group: one source, no duplication.
- **Pipeline, Clients, Projects, Revenue:** re-skinned with the kit, reusing the existing business services and APIs (no backend rewrite).
- **Studio ↗** links to the Factory content pages `(factory)`.

### 5.7 Map (game layer)

- Replace the screen-pixel grid clustering in `components/lyfe-map.tsx` (it rebuilds DOM markers on every zoom and recomputes centroids, which is why pins jump):
  - use a MapLibre GeoJSON source with `cluster:true` (`clusterRadius 48`, `clusterMaxZoom 14`);
  - render clusters and points as **layers** (circle + symbol, category glyphs via `map.addImage`);
  - cluster tap → `getClusterExpansionZoom`, then `easeTo`;
  - labels via `text-field` + `text-optional:true`.
- The safehouse and the selected pin are separate unclustered sources. The selected pin's DOM marker (if any) is created once and moved.
- Category ＋ entries in the Place sub-flow can drop a pin on the Map › Places tab.
- Test: 20 pins have identical lngLat at zoom 11/13/15, and the `Marker` constructor isn't called on zoom.

### 5.8 Story (game layer)

Build LOT30 P13 as specified, styled with §3:
- the Story menu with campaign cards over art;
- the campaign screen (Missions · Operations · Tasks · Stats · Rewards);
- mission detail;
- the Tracked strip;
- the Complete / Boss Down / Failed overlays;
- EMPIRE, ICON (Omni Presence), OLYMPIAN (Eighty-Two), Side Jobs (Pool Master, AURA).

Mission progress comes **only** from `life_actions` via the engine. Entry points: the Today tracked strip, Menu › Story, and the rail.

### 5.9 Settings

- **Program:** length, directions, wake time, morning protocol. This is where the old setup sheet lives now, as a normal page saved once.
- **Notifications:**
  - `PushToggle` re-skinned, with clear states: Not installed (iOS "Add to Home Screen" steps) · Not configured · Blocked · Off · On;
  - a "Send test" button;
  - add `GET /api/lifesium/push/status` (configured, subscriptions, last send, last error).
  - VAPID keys **are already set on Render**. Verify `configured:true` on prod. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` is inlined at build time, so redeploy if it was added after the last build, and give the scheduler worker the keys if it sends.
  - Verify `scripts/scheduler.js` → `/api/cron/lifesium-day-reminders` sends: morning at wake time · 10 min before each planned timed action · 20:30 plan tomorrow · 22:30 close warning if < 100%. Log each send to `life_reminders` with its status.
  - Write `docs/lyfe-push-setup.md`.
- **Haptics & sound:** toggles + a test button per haptic pattern (verify on iPhone).
- **Integrations:** Google Calendar connect/status.
- **Agents.**
- **All pages:** an escape-hatch list of every route.

---

## 6. Known bugs: each must have a regression test

| Bug | Cause | Fix |
|---|---|---|
| Capture logs a date as Deep work | "Auto" default, all open habits sent to the AI, the model's kind overwrites the user's, suggestions pre-ticked ≥ 0.6, no Date type, no undo | §5.2 |
| No haptics on iPhone | `haptic()` called after `await` | §2.3 mutation hook + §3 haptics |
| No notifications | toggle only in old Factory settings; status unverified | §5.9 |
| Map pins move on zoom | screen-grid clustering + marker rebuild | §5.7 |
| Menu vanished / double logo / chat overlap | LYFE as a skin over the Factory shell | §2.1 + §4 |
| Setup sheet keeps opening | auto `"setup"` sheet on Today | §5.1 / §5.9 |
| Shop empty | no catalog or wallet | §5.4 |
| Slow open + spinner | client-only fetch, 990 KB JS, 448 KB CSS, 4 fonts | §2.1, §2.3, §2.5 |
| iOS zoom on input, sticky hover, toolbar jumps, status-bar tap does nothing | inputs < 16px, bare `:hover`, `100vh`, nested scroll container | §2.6 |

---

## 7. Data migrations (idempotent scripts in `migration/`, registered tables)

- `add-lifesium-actions.js`: `life_actions` + indexes (`started_at`, `category`, `mission_id`, `calendar_event_id`). Backfill from existing habit logs, day actions and applied captures (`source='auto'`, points 0, so no double award).
- `add-lifesium-wallet.js`: `life_wallet_ledger` + the `opening_balance` row.
- `add-lifesium-shop.js`: shop tables + catalog seed.
- `add-lifesium-xp-reversal.js`: whatever `reverseXp` needs (e.g. allow a `reversal_of` column on the XP events table).
- `remove-lifesium-rivals.js`: **don't drop** `life_rival_events`. Stop reading and writing it, and mark it deprecated in `db/factory-tables.json` (data kept, Gabriel decides later).

Every script is safe to re-run, and logs what it did.

---

## 8. Phases (in order; each phase is a set of small green commits)

| Phase | Content | Done when |
|---|---|---|
| **0 · Hotfix** | On the current code: remove "Auto", the user's kind wins in `sanitizeVision`, filter candidates by category, no pre-ticks, add the Social category. Pure bug fix, before the refactor. | The place-photo test passes; deploy |
| **1 · Foundation** | Prettier formatting-only commit → root layout split `(lyfe)`/`(factory)` + import restrictions → tokens.css + CSS Modules + document scroll + z-index + 16px inputs → UI kit (Sheet, CheckRow, Tabs, Carousel, WheelPicker, HoldButton, Ring…) → `useLyfeMutation` + haptics/sound fix → server-first data → SW app shell + offline → bundle budget + check-routes + mobile Playwright projects | Budgets met, no `is-lyfe-screen`, Lighthouse ≥ 90 |
| **2 · Engine & ledgers** | `engine/*` pure + tests, `life_actions`, wallet ledger, `logAction`, `undoAction`, `reverseXp`, rivals removed | Engine tests green; every existing award path goes through `logAction` |
| **3 · Shell & Today** | Pause menu + rail + section tabs + redirects, top bar, Today rebuild, Settings › Program (setup moved), push status + Notifications settings | Today acceptance (§5.1) |
| **4 · ＋ & Calendar** | New action sheet, vision rewrite, undo/change category, Calendar Day/Week/Planned vs Done | §5.2 + §5.3 tests |
| **5 · Shop & Character** | Shop full, Character tabs (Stats, History, Money, Inventory, Properties empty state) | §5.4 + §5.5 tests |
| **6 · Business, Map, Story** | Work in the kit, map clustering, LOT30 P13 Story | §5.6–5.8 tests |
| **7 · Resume LOT30** | P4 training (on the drafted schema, inside Character › Body) → P5 meals → P8 reminders → P9 names → P10 skills → P12 loot | Per LOT30 |

---

## 9. Definition of done (Phases 0–6)

- [ ] `(lyfe)` has its own root layout. No Factory component, CSS or library loads on LYFE routes (lint rule passes).
- [ ] `/today`: ≤ 180 KB JS gz, ≤ 25 KB CSS gz; data in the first HTML; LCP < 1.5 s on Fast 4G (WebKit).
- [ ] Opening offline shows the last data + a pending pill. Offline checks replay with no duplicates.
- [ ] Document scroll; inputs ≥ 16px; no bare `:hover`; no `100vh`; no `!important`; no LYFE file > 250 lines.
- [ ] Navigation = Today · ＋ · Menu (7 sections); the desktop rail has 8 entries; every legacy route redirects.
- [ ] The top bar shows balance, streak and Heat on every LYFE screen; the balance updates instantly on check.
- [ ] Today shows only: date line, execution block, Up next, Today list, tracked strip. No auto sheet, no rivals.
- [ ] Every point/XP/mission change comes from `logAction` → engine, written to `life_actions` + `life_wallet_ledger`; undo works for 24h.
- [ ] ＋: Gabriel picks the category, the AI only hints (dashed), nothing is pre-ticked, the note = the title, time is auto and editable, private categories are respected.
- [ ] Calendar Planned vs Done matches Google events to actions.
- [ ] The shop shows ≥ 10 items at 0 points, with hold-to-buy, a locked state and the Heat lock.
- [ ] Character has Stats, Body, History (Day/Month/Photos), Properties, Money and Inventory.
- [ ] Map pins are stable across zoom (test).
- [ ] A haptic fires on an iPhone check (test page); the push "Send test" arrives on Gabriel's iPhone.
- [ ] The mobile Playwright suite (WebKit + Chromium) is green; Lighthouse mobile perf ≥ 90 / a11y ≥ 95.
- [ ] `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run predeploy` pass.

## 10. Ask Gabriel (use the defaults until answered; list them in the PR notes)

1. Business stats: DMs/day target 50, calls booked, value assets. Are these the right 3?
2. Business task points: acquisition 20 / delivery 10 / builder 0 + tax: OK?
3. Google Calendar env on Render (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI`): set?
4. Property/asset tiers (empty state until answered).
5. Campaign/shop art: generate from `docs/lyfe-campaign-art-prompts.md` in Higgsfield. Fallback images until then.
6. Rival data in `life_rival_events`: keep archived or delete?
