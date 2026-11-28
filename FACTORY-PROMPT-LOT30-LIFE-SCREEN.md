# LOT30 — LYFE becomes the screen you live through

One document, the only source for this lot. Read it fully before writing code. Each phase (P1 → P13) ships on its own, with `npm run predeploy` green, a commit, and a deploy to Render. Don't start a phase before the previous one is deployed.

---

## 0. How to work

### 0.1 Skills to load (installed in `~/.codex/skills/`)
| Skill | Use it for | Ignore |
|---|---|---|
| `mobile-developer` | PWA app feel, offline-first writes, optimistic UI, push, lifecycle (background/foreground), the testing checklist in `resources/implementation-playbook.md` | Everything React Native / Flutter / native. LYFE stays a Next.js PWA; don't port it. |
| `alirezarezvani-senior-frontend` | Component architecture, Server vs Client components, bundle size, accessibility checklist, "Assumptions and verifiable success criteria" discipline | Its `scripts/*.py` and `references/*.md` were **not installed** (only `SKILL.md` exists). Don't call them and don't scaffold a new project. |
| `alirezarezvani-senior-backend` | API design, validation, transactions, indexes, idempotency, N+1 checks | Its migration tool and scripts. **Repo rule wins:** schema changes are idempotent Node scripts in `migration/` + a manual edit of `prisma/schema.prisma` + `npx prisma generate`. Never use `prisma db push` / `migrate`. |
| `gsap-skills-gsap-plugins` | Every LYFE animation (see §P1.5). `npm install gsap @gsap/react`; all plugins are free from the public package. | GSDevTools in production. |

Read the relevant skill at the start of each phase. In the phase's commit message, write one line per skill you used and what you applied from it.

### 0.2 Repo rules (from `CLAUDE.md`)
- `npm run db:check-boundary` before and after each phase. No `nerve_*` access. Declare every new `life_*` table in `db/factory-tables.json`.
- UI text in English. Canonical English routes.
- Checks: `npx tsc --noEmit`, `npm run build`, `npm run predeploy`.
- **Before P1:** the working tree has uncommitted changes (`components/work-page.tsx`, `app/work.css`, `app/api/business/*`, `components/lyfe-dock.tsx`, `components/factory-shell.tsx`, `app/tasks/page.tsx`, `app/layout.tsx`, `public/ares-lab-logo.svg`). Review them, finish them and commit them separately. Don't overwrite them.
- The **Game Bible** (`migration/data/lifesium-bible.json`) is the source of truth for points, Heat, shop prices, skills, ranks and reminders. Read values from it and don't hardcode copies. If this doc and the Bible disagree, the Bible wins, except where this doc explicitly says "overrides the Bible".

### 0.3 Product principle
LYFE is the one screen Gabriel lives through. Habits, workouts, meals, business tasks, content, people met: everything is an **item of the day**, and every item feeds the same loop:

```
item done (+ proof when it makes sense)
  → points into the wallet (spendable in the Shop)
  → XP (level and rank, never lost)
  → stat + skill progress (STR END DSC INF TRD MND CFT, English, Sales…)
  → Day executed % → streak → multiplier, Heat, chests, unlocks
```

**The 10-second rule:** anything Gabriel does in real life must be loggable from the phone in under 10 seconds. A feature that misses this isn't done.

---

## 1. Audit (verified in code, 18/11/2026)

| Problem | Cause in the code |
|---|---|
| Missions and pictures don't match | `lib/lifesium/missions.ts` guesses art from `ART_BY_DOMAIN` (`mastery → pool`, `cardio → bike route`, `discipline/health → phuket-day-night`). Templates have no `image_key`. Gabriel's own proof photo never replaces the stock art. |
| Photos are orphans | Captures link to items only through the `used_for` JSON. The dock camera has no context. `/captures` asks to paste a URL. `/galerie` shows Factory pieces, not life photos. |
| No workout, no food | The daily missions require proofs `workout_log` / `meal_capture` that don't exist. `/body` is a static placeholder. |
| No shop, no spending | No route and no table. `awardXp` refuses negative points, and `life_character.total_points` is lifetime earned, so there is no wallet at all. |
| The Today UI isn't an app | 5 stylesheets (`globals.css` 1431 lines, `black-theme.css`, `gta-layer.css`, `lyfe-mobile.css`, `lyfe-map.css`) with 118 `@media` blocks fighting each other. There's no container or type scale. The rings are flat SVG with no motion system. |
| Morning setup | Run in the morning, with a "why" per action, which takes too many questions. |
| No reminders | `push.ts` exists but has no scheduler. VAPID keys are missing in Render. |
| Heat does nothing | `lib/lifesium/heat.ts` returns 0, while the `life_heat_events` table exists. |
| Skills | `life_skills.hours` is INT (30 minutes can't be logged), and nothing writes `life_skill_logs`. |
| Mission names | Generic titles, plus a `"The Next Move"` fallback. |

---

## P1 — App shell, design system, motion (the base for everything else)

### P1.1 One stylesheet, one set of tokens
- Create `app/lyfe.css`, loaded only by LYFE routes (`/today`, `/plan`, `/map`, `/body`, `/body/*`, `/shop`, `/history`, `/character`, `/character/*`). Move every LYFE rule out of `globals.css`, `black-theme.css`, `gta-layer.css` and `lyfe-mobile.css`. **Delete** dead rules instead of overriding them. Factory (business/content) pages keep their own styles, untouched.
- Tokens on `:root`:
  - Colours: `--bg #000`, `--surface #0f0f12`, `--surface-2 #18181d`, `--surface-3 #222229`, `--line rgba(255,255,255,.08)`, `--text #fff`, `--text-2 rgba(255,255,255,.62)`, `--text-3 rgba(255,255,255,.38)`.
  - Accents: `--red #FF3B4E` (Today's 5), `--violet #A66BFF` (Morning), `--green #3DDC84` (Body), `--gold #FCB131` (points/wallet), `--blue #4DA3FF` (info), `--heat #FF6A1A`.
  - Rarity: common `#B8BCC6`, rare `#4DA3FF`, epic `#A66BFF`, legendary `#FCB131`.
  - Radius 24 / 18 / 12 / 999. Spacing 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48.
  - Type: Inter variable, `font-variant-numeric: tabular-nums` on every number. Scale: hero 72/300, h1 28/650, h2 20/600, body 15/450, caption 12/500 uppercase +0.08em tracking.
  - Elevation: no box shadows on cards. Use the surface steps + 1px `--line`. Glow is only for rings and rarity.
- Dark only. Body background `#000`.

### P1.2 App shell (feels like a native iOS app)
- `components/lyfe/app-shell.tsx`: top bar (56px + `env(safe-area-inset-top)`), scrollable content, bottom tab bar (64px + `env(safe-area-inset-bottom)`).
- Tab bar: **Today · Map · [Capture] · Shop · Me**. Capture is a raised round button in the centre. Remove the Missions and Work tabs: missions live in Today/Map, and business tasks live in Today (P10). `/tasks` stays reachable from Me → Work and from the desktop sidebar.
- Each tab keeps its own scroll position, and switching tabs never remounts the shell.
- iOS PWA details (all mandatory):
  - Use `100dvh`, never `100vh`.
  - Inputs ≥16px so iOS doesn't zoom.
  - `overscroll-behavior: contain` on sheets.
  - `-webkit-tap-highlight-color: transparent`.
  - Tap targets ≥44px; rows are 56px.
  - No hover-only affordances.
  - `apple-mobile-web-app-status-bar-style: black-translucent`.
  - `user-select: none` on controls.
- Desktop (≥1100px): the sidebar stays (a Gabriel decision). The content area is a 2-column grid: `minmax(400px, 480px)` main column + a `1fr` context panel (Today → timeline/photos of the day, Shop → item detail, History → day detail). Max total width 1280px, centred. Nothing stretches to full width.
- Tablet (700-1099px): a single column of 560px, centred.

### P1.3 Component kit (`components/lyfe/ui/*`; build these once, everything else uses them)
`Card`, `ListRow`, `CheckRow` (56px, a big check circle on the left, swipe left reveals actions), `Sheet` (bottom sheet, snap points 50% / 92%, drag to dismiss, backdrop), `Ring` / `RingStack`, `Counter` (animated number), `Stepper` (− value +, long-press repeats), `Chip` / `ChipGroup`, `Segmented`, `Scale10` (1-10 selector, see P4), `Timer` (count up/down, survives reload from a server timestamp), `ProgressBar`, `Toast` (with Undo), `Celebration` (full screen), `EmptyState`, `Skeleton`, `HoldButton` (press and hold 800ms to confirm, with a ring that fills), `PhotoThumb`, `IconTile` (category icon on a tinted square, used when there's no photo).

Every component meets the senior-frontend accessibility checklist: semantic elements, `aria-label` on icon buttons, visible focus, contrast ≥4.5:1 for text.

### P1.4 Data behaviour (mobile-developer: offline-first)
- Every tick / log is **optimistic**: the UI updates instantly and the request runs in the background. On failure, roll back and show a toast with Retry.
- Mutations carry a client-generated `Idempotency-Key` (UUID). The server stores it (`life_idempotency` table, 48h TTL) and returns the first result on replay. A double-tap must never give points twice.
- Offline queue: if `navigator.onLine` is false or the fetch fails on the network, the mutation goes to IndexedDB and is replayed in order on `online` / app focus. A small "2 pending" pill shows in the top bar.
- Today data comes from **one** endpoint, `GET /api/lifesium/today?day=YYYY-MM-DD`, that returns everything the screen needs (rings, timeline, wallet, Heat, streak, week strip) in one query plan. Target p95 < 300ms on Render. Use SWR with `mutate` for optimistic updates.
- All day boundaries use `Asia/Bangkok` through `lib/lifesium/clock.ts` only. Delete the local `localDay` helpers in components and use the shared one.

### P1.5 Motion system (GSAP)
- `lib/client/gsap.ts`: register `useGSAP`, `DrawSVGPlugin`, `Flip`, `Draggable`, `InertiaPlugin`, `SplitText`, `CustomEase`, `MotionPathPlugin` and `Physics2DPlugin` **once**. Define the eases: `CustomEase.create("lyfe.out", "0.16,1,0.3,1")` and `CustomEase.create("lyfe.spring", "0.34,1.56,0.64,1")`.
- Durations: micro 0.15s, ui 0.25s, emphasis 0.45s, ring 0.6s, celebration 1.2s.
- Wrap all motion in `gsap.matchMedia()` with a `prefers-reduced-motion: reduce` branch that just sets end states.
- Where each plugin is used:
  - **DrawSVG** for ring progress (P2).
  - **Flip**: a ticked row animates from "to do" into the "done" group of the timeline; shop grid filtering.
  - **Draggable + Inertia**: sheets (drag to dismiss with velocity), swipe actions on `CheckRow`, the drag-to-reorder of Tomorrow's 5 (P3).
  - **MotionPath**: a "+30" chip flies from the ticked row into the wallet chip in the top bar, then the wallet `Counter` rolls up.
  - **SplitText**: celebration titles ("DAY EXECUTED", "NEW RECORD", "UNLOCKED"). Revert on unmount.
  - **Physics2D**: loot/chest confetti (P12).
- New LYFE code uses GSAP only. Don't mix framer-motion inside a LYFE component, and don't refactor Factory pages that use framer-motion.
- Haptics (`lib/client/haptics.ts`): light on tick, medium on ring close, success pattern on celebrations, warning on blocked purchases.
- Sounds (the Kenney CC0 pack already chosen): tick, ring close, purchase, loot by rarity. A global mute toggle lives in Me → Settings. Sounds are off when the device is in silent mode where detectable.

### P1.6 Layout tests
`tests/lyfe-layout.spec.ts` (Playwright): for each LYFE route at widths 375, 390, 768, 1280 and 1440, assert:
- `scrollWidth <= innerWidth`;
- no element overlaps the tab bar;
- the tab bar is visible on mobile and hidden on desktop.

Save the screenshots to `review/lot30/`.

**P1 done when:** the layout tests pass, `/today` scores Lighthouse mobile performance ≥85 and accessibility ≥95, and there's no LYFE rule left in `globals.css` / `black-theme.css` / `gta-layer.css`.

---

## P2 — Today (the 545 structure, LYFE's identity)

Reference: `design-reference/545/home-rings.jpg`, `home-timeline.jpg`, `todays-five-sheet.jpg`, `morning-sheet.jpg`. Copy the **structure and feel**, not the brand.

### P2.1 Layout, top to bottom
1. **Top bar:** date `Wed, Nov 18 ▾` (opens the week strip expanded), Heat flames (0-5, hidden at 0), streak chip `🔥 18`, wallet chip `◆ 1,240` (tap → Shop), avatar → Me.
2. **Hero:** caption `EXECUTION · DAY 12 OF 90` (season program), number `86%` at 72px, a pill on the right with the rank title and `7d avg 81%`.
3. **Ring block:** rings on the left, legend on the right.
4. **Week strip:** 7 pills (Sun → Sat). Today is filled red. Past days get a dot coloured by their result (green 100%, amber ≥70%, red <70%, grey no data). Tapping a past day opens History → Day.
5. **"Up next" card:** the single next item due (time, title, a 1-tap ✓ and a "Start" button for workouts).
6. **Timeline "Today":** every item ordered by time, grouped as **Morning / Day / Evening**, with done items collapsing into "Done · 7" at the bottom of each group (Flip animation).
7. **Live drops:** active surprise challenges (P12) with countdowns.
8. **Campaigns strip:** 5 small cards (EMPIRE, ICON, OLYMPIAN, MERCENARY, IRON DISCIPLINE) with today's points into each. Tapping one opens that campaign in the Story menu (P13). The **Tracked HUD** (P13.6 D) sits under the hero.

### P2.2 Rings (redesigned)
- 3 concentric rings, outer to inner: **Today's 5** (red), **Morning** (violet), **Body** (green = (workout done ? 1 : 0) + meals eaten as planned + water 3L, divided by the planned total). Remove the "Program days" ring: season progress is the caption in the hero.
- Geometry at 240px: strokes 24 / 20 / 16, 6px gaps, round caps.
- Each ring has a track at 12% opacity of its colour, a linear gradient along the arc (colour → colour lightened 15%), a 6px blur glow under the progress arc, and a small glyph circle riding the arc tip (as in 545).
- Overflow beyond 100% draws a second lap with a darker shade.
- Animation: on load, all 3 draw from 0 with 80ms stagger (DrawSVG, `lyfe.out`, 0.9s). On change, they tween from the old to the new value (0.6s). When a ring closes: a scale pulse 1 → 1.04 → 1, the glow brightens, a medium haptic, a sound, and the legend number flashes.
- Legend: `Today's 5  3/5 tasks`, `Morning  4/4 habits`, `Body  2/4 done`, each number at 28px in its ring colour.
- Tapping a ring opens its sheet: the 5 / morning checklist / body (workout + meals + water).
- **Day executed % stays the LOT29 engine** (`lib/lifesium/day-executed.ts`); only the parts change: five, morning, body (replacing "goals"). Update the engine and its tests.

### P2.3 Timeline row
`CheckRow`: time (left, 13px), title (16px/600), a subtitle (skill tag · points `+30`), and a photo thumbnail or `IconTile` on the right.
- Tapping the circle ticks it: optimistic, haptic, the "+pts" MotionPath, the row moves to Done.
- Swiping left reveals **Snooze 30m · Skip · Photo**.
- A long press opens the item detail sheet: full brief, proof, reminder time, linked task/mission, history of the item.
- Items requiring a photo proof open the capture sheet on tap instead of ticking directly. The row shows a 📷 badge.

**P2 done when:** a 390px screenshot of `/today` next to the 545 reference reads as the same family, ticking updates the rings in under 100ms (optimistic), and the reduced-motion branch works.

---

## P3 — Plan tomorrow, tonight (replaces the morning setup)

- Route `/plan` (sheet on mobile). Entry points: a "Plan tomorrow" card on Today after 18:00, the 20:30 "Day close" reminder (Bible), and Me.
- **3 screens, under 60 seconds in total:**
  1. **Tomorrow's 5.** Suggestions are prefilled and ordered by priority:
     1. unfinished items from today;
     2. business tasks due ≤ tomorrow (acquisition tasks first, see P10);
     3. calendar events;
     4. active missions;
     5. the Bible daily schedule blocks (outreach A/B, content block).

     Tap to pick (max 5) and drag to reorder (Draggable). Each pick gets a time slot chip (morning / midday / afternoon / evening, or an exact time). Free text is allowed.
  2. **The hard one.** Tap one. Nothing else. **No "why" field per action.** A "why" can be set once on a recurring item in Settings.
  3. **Body.** Wake time (default = Bible 06:00), workout (none / heavy / Muay Thai / swim / run / ride + time), today's meal plan already loaded from P5 (just confirm, or switch "plan variant"), and clothes & bag ready ✓. Then a **Lock in** button with a HoldButton celebration.
- Morning steps are configured **once** in Me → Settings → Morning routine (defaults = the Bible morning protocol). Nothing is asked in the morning; it's only ticking.
- No plan by 23:59 → Today shows a single "Plan in 30s" card the next morning. Nothing is blocked.
- `plan_tomorrow` (10 pts, core, Bible) auto-completes when the plan is locked before lights out.
- Data: reuse `life_day_plans` / `life_day_actions` (for `day + 1`). Add `slot text`, `planned_time time`, `is_hard boolean` to `life_day_actions`. Drop the use of the per-action "why".

---

## P4 — Training (deep)

### P4.1 Data (`migration/add-lifesium-training.js`, idempotent)
- `life_exercises`: `id`, `name`, `kind` (`weight_reps`, `bodyweight_reps`, `assisted_reps`, `time`, `distance_time`, `rounds`), `muscle_primary`, `muscles_secondary text[]`, `equipment` (`barbell`, `dumbbell`, `machine`, `cable`, `bodyweight`, `kettlebell`, `band`, `other`), `default_rest_s int default 90`, `is_custom bool`, `archived bool`.
  - Seed about 60 standard exercises: bench press, incline DB press, OHP, dips, push-ups, pull-ups, chin-ups, lat pulldown, barbell row, cable row, face pull, squat, front squat, leg press, RDL, deadlift, lunges, leg curl, leg extension, calf raise, hip thrust, biceps curl, hammer curl, triceps pushdown, skull crusher, lateral raise, rear delt fly, plank, hanging leg raise, ab wheel, farmer carry, plus Muay Thai (pads, bag, sparring, clinch, shadow boxing, skipping) and swim (freestyle, breaststroke, kick drills).
  - Custom exercises can be added in 2 fields.
- `life_workouts`: `id`, `day date`, `type` (`strength`, `muay_thai`, `swim`, `run`, `ride`, `walk`, `mobility`, `sport`, `other`), `title`, `status` (`active`, `finished`, `discarded`), `started_at`, `ended_at`, `duration_min`, `place_id null` (life_places), `with_partner text null` (e.g. "Justin" → co-op bonus, Bible), `energy_before int null (1-5)`, `intensity_satisfaction int null check 1..10` (**required to finish**), `notes`, `distance_m int null`, `calories int null`, `avg_hr int null`, `template_id null`, `mission_id null`, `created_at`.
- `life_workout_exercises`: `id`, `workout_id`, `exercise_id`, `sort`, `superset_group int null`, `notes`.
- `life_workout_sets`: `id`, `workout_exercise_id`, `sort`, `kind` (`warmup`, `working`, `drop`, `failure`), `weight_kg numeric(6,2) null`, `reps int null`, `duration_s int null`, `distance_m int null`, `rounds int null`, `rpe numeric(3,1) null`, `done bool`, `done_at`.
- `life_workout_templates` + `life_workout_template_items` (exercise, target sets, target reps range, target rest). Templates are created by "Save as template" from any finished session. **Seed none**: Gabriel's program comes from Gabriel.
- `life_personal_records`: `id`, `exercise_id`, `kind` (`max_weight`, `max_reps_at_weight`, `est_1rm`, `max_volume_session`, `max_reps_bodyweight`, `longest_distance`, `fastest_pace`), `value numeric`, `set_id`, `achieved_at`.
- `life_body_metrics`: `id`, `day date unique`, `weight_kg`, `body_fat_pct null`, `waist_cm null`, `chest_cm null`, `arm_cm null`, `thigh_cm null`, `photo_capture_ids text[]`, `note`.

### P4.2 Three ways in
1. **Live session** (at the gym):
   - Start: blank, from a template, or "Repeat last <type>". The top bar shows a running timer (from `started_at`; it survives closing the app). A mini "Workout in progress · 32:10" bar sits above the tab bar on every screen.
   - Add an exercise: search, with recent/frequent first and muscle filters.
   - Each exercise card shows the sets table: `SET · PREVIOUS · KG · REPS · ✓`.
     - **PREVIOUS** shows the same set from the last session ("80 × 8") in `--text-3`. Tapping it copies it.
     - KG/REPS use big steppers (±2.5 kg, ±1 rep) with a numeric keypad on tap.
     - Swipe a set to delete it. "Add set" duplicates the last one.
   - Ticking ✓ on a set (haptic) starts the **rest timer** (exercise default, editable ±15s). It's a ring countdown in a floating pill; at 0 there's a haptic + sound, and a push notification if the app is in the background.
   - The kind adapts the columns: time-based → `TIME`, Muay Thai → `ROUNDS × MIN`, swim/run/ride → `DISTANCE · TIME · PACE` (pace auto-computed).
   - Supersets: link 2 exercises; the rest timer only starts after the last one.
   - PR detection runs live. A set that beats a record gets a gold `PR` badge and a small burst immediately.
   - **Finish** → the summary sheet: duration, total volume (kg), sets, PRs list, muscles hit (front/back body silhouette heat map, SVG), and then the **required** question:

     > **How satisfied are you with your intensity today?**

     `Scale10`: 10 large tappable segments in a row, the selected number shown at 64px, colour from red (1) through amber (5) to green (10), with a label under it: 1-3 "Coasted", 4-6 "Solid", 7-8 "Pushed", 9-10 "Full send". A haptic tick per step.

     Then optional energy before (1-5 emoji), photo, note, and "Save as template". Save → celebration with the points breakdown.
2. **Quick log** (after the fact, under 10 seconds): type (icon chips), length (chips 20/30/45/60/75/90/120 + custom), satisfaction 1-10, optional photo/partner/note. It can be expanded later into exercises from the History.
3. **From a watch screenshot:** a capture tagged "workout" asks the vision agent (`lib/lifesium/vision.ts`) to extract distance, duration and calories, and prefills a quick log for confirmation. Never auto-save.

### P4.3 Pull-ups (the Bible core: 50 a day)
A daily pull-up counter card in the Morning/Body sheet: buttons +5 / +10 / +custom, a ring to 50, and a record of the day's sets. It auto-completes `pullups_50` (10 pts). The best single set feeds the `max_reps_bodyweight` PR and the `pullup_record` mission ("Bar Raiser", P9).

### P4.4 Weigh-in (the Bible core: wake 06:00 + weigh-in)
- The morning block has a weight row with a numeric input (one decimal, keypad opens immediately, last value prefilled). It completes `wake_weighin` (10 pts) when done before 07:00 (the Bible streak rule).
- The weekly measurement + physique photo (Sunday, `weekly_photo` 50 pts, `physique_check` mission) uses a guided capture: front, side, back, with a ghost overlay of last week's photo at 30% opacity for the same framing.

### P4.5 `/body` screen (tabs: Training · Food · Body)
**Training tab:**
- This week: sessions vs target (target set in Settings, default 5), minutes by type (stacked bar), and average satisfaction.
- Calendar: last 12 weeks, one square per day coloured by session type, with an intensity dot.
- Volume per muscle group this week vs last week (horizontal bars).
- Satisfaction trend: the last 30 sessions (line + 7-session average).
- Records: the PR list, newest first.
- Exercise detail (tap an exercise): best e1RM line over time (Epley `w × (1 + reps/30)`), top set per session, every session's sets, and the rest default setting.
- Session list: cards with type icon, title, duration, volume, satisfaction badge, photo, partner. Tap → full detail, editable.

**Body tab:**
- Weight chart with the raw points + 7-day moving average + the OLYMPIAN target line (82 kg) and deadline (2027-02-28, from the Bible). Show the projected date at the current trend.
- Measurements table, and the physique photos side by side (any two weeks, swipe compare).

### P4.6 Rewards (Bible values)
- `heavy_session` 30 pts (or `muay_thai` 30; either satisfies the core), `swim_cardio` 20 and `pullups_50` 10 are auto-completed by the matching logs.
- `with_partner = Justin` → `coop_justin` +10 (Bible).
- New PR → +25 pts and +1 STR (overrides the Bible: it isn't defined there).
- Satisfaction 9-10 → "Full send" +10 pts (overrides the Bible: it isn't defined there).
- XP equals points (Bible: `pays_same_as_xp`). Stats: strength / Muay Thai → STR, swim / run / ride → END.
- Skill minutes: `muay_thai` → skill Muay Thai, `swim` → skill Swimming (P10).
- The workout closes today's **Iron Hour** daily mission (P9).

### P4.7 API
`POST /api/lifesium/workouts` (start or quick log), `PATCH /api/lifesium/workouts/:id` (edit/finish), `POST /api/lifesium/workouts/:id/exercises`, `POST|PATCH|DELETE /api/lifesium/workout-sets/:id`, `GET /api/lifesium/workouts?from&to`, `GET /api/lifesium/exercises?q`, `GET /api/lifesium/exercises/:id/history`, `POST /api/lifesium/body-metrics`.
- All mutations are validated with zod and accept an Idempotency-Key.
- Finishing a session is one transaction: set the status, compute PRs, award points, complete habits and the mission.
- Indexes: `(day)` on workouts, `(workout_exercise_id, sort)` on sets, `(exercise_id, kind)` on records.

### P4.8 Tests
`tests/training.test.ts` must cover:
- finishing a session without a satisfaction is refused, and 0 or 11 are refused;
- the PR detection cases;
- the Epley formula;
- points are not awarded twice on a double finish (idempotency);
- a quick log completes the right habit;
- the timer survives a reload (started_at based).

---

## P5 — Nutrition = checking the meal plan

Gabriel defines his meal plan **in advance**. Day to day, he only checks off what he ate. No calorie counting in the daily flow.

### P5.1 Data (`migration/add-lifesium-nutrition.js`)
- `life_meal_plans`: `id`, `name` (e.g. "Cut — base"), `active bool` (only one active), `created_at`.
- `life_meal_plan_slots`: `id`, `plan_id`, `weekday int null` (null = every day; 0-6 overrides that day), `slot` (`breakfast`, `snack_am`, `lunch`, `snack_pm`, `dinner`, `shake`), `time time`, `title` (e.g. "Chicken rice + greens"), `items text[]` (lines like "200 g chicken breast"), `protein_g int null`, `kcal int null`, `image_capture_id null`, `sort`.
- `life_meals`: daily instances. `id`, `day`, `plan_slot_id`, `slot`, `time`, `title`, `status` (`planned`, `eaten`, `swapped`, `skipped`, `cheat`), `swap_text null`, `swap_on_plan bool null`, `capture_id null`, `done_at`, `purchase_id null` (when a cheat meal is redeemed).
- `life_off_plan_logs`: `id`, `day`, `at`, `text`, `capture_id null`. This is honest logging of anything eaten off plan.
- `life_water_logs`: `id`, `day`, `ml`, `at`.

### P5.2 Meal plan editor (Me → Nutrition, or `/body` Food tab → "Edit plan")
- A list of slots with time and title. Tap a slot to edit its title, items, time, optional protein/kcal and a reference photo. Add/remove slots. A per-weekday override toggle ("Sunday is different").
- Multiple plans with one active ("Cut", "Maintenance", "Travel"), plus "Duplicate plan".
- The daily instances (`life_meals`) are generated for tomorrow when the evening plan is locked (P3), or at 00:00 if it wasn't.

### P5.3 Daily checking
- Meals show in the timeline at their time with a 56px `CheckRow`: **tap = Eaten as planned** (+pts, Flip to done).
- Swipe left: **Swapped** (one line "what instead?" + toggle "still on plan?"), **Skipped**, **Cheat** (enabled only if an unused Cheat meal reward exists in the inventory; it consumes it).
- There's a "+ Off-plan" button at the bottom of the Body sheet. Logging off-plan food is honest and **breaks Diet 100%** for the day. It doesn't cost points.
- **Water:** a bottle widget with a +600 ml tap (the Bible reminders are 600 ml × 5) and +250 ml. Fill animation to 3 L. It completes `water_3l` (10 pts).

### P5.4 Rules (Bible)
- `diet_100` (30 pts, core) auto-completes at the day close if every meal is `eaten`, `swapped` with `swap_on_plan = true`, or `cheat` with a redeemed reward, **and** no off-plan log exists.
- `clean_streak_7` (7 days with no cheat meal) gives +200 pts and grants a **cheat meal token**. The Shop's Cheat meal requires that token.
- Missed check-ins: meals still `planned` 3h after their time trigger a reminder "Did you eat lunch as planned?" with a direct ✓.

### P5.5 `/body` Food tab
- This week: a grid of days × slots, cells green (eaten), teal (swapped on plan), amber (swapped off plan), red (skipped), gold (cheat), grey (pending).
- Adherence 7d / 30d %, current clean streak, cheat meals used this month, average water, and the diet 100% day count.
- Plan view: the active plan as cards (title, items, time).

### P5.6 Tests
Diet 100% logic (each status combination), a cheat without a token is refused, a token is granted at 7 clean days, water aggregation, and instance generation from the weekday overrides.

---

## P6 — Shop (deep)

### P6.1 Wallet first (fixes "no spending")
- New table `life_wallet_ledger`: `id`, `at`, `day`, `delta int` (signed), `kind` (`earn`, `spend`, `refund`, `tax`, `bonus`, `loot`, `adjust`), `source_type`, `source_id`, `note`, `unique(kind, source_type, source_id)`.
- `awardXp` writes the matching `earn` row in the same transaction. Backfill the ledger from `life_xp_events.points_delta`.
- **Balance = Σ delta**, floored at 0 (Bible: `floor_balance_at_zero`). `life_character.total_points` stays lifetime earned (for stats).
- The Tinkerer tax (Bible: −50 pts per hour of internal tooling until client 5) writes `tax` rows. It never touches XP.
- Daily soft cap (Bible): earnings over 450 pts in a day are multiplied by 0.25. Show "Soft cap reached" in the breakdown.
- The streak multiplier (Bible: 1.1 / 1.25 / 1.5 / 2.0) applies to earn rows. `computeMultiplier` already exists in `bible-engine.ts`, so wire it in.

### P6.2 Catalog data
- `life_shop_items`: `id`, `key`, `name`, `description`, `icon` (lucide name), `image_url null`, `tier` (`quick`, `mid`, `big`, `power`, `cosmetic`, `asset`), `category` (`screen`, `food`, `rest`, `outing`, `wellness`, `gear`, `game`, `look`), `price int`, `real_money bool`, `est_cost_thb int null`, `vault text null` (`fun`), `duration_min int null` (timed rewards), `cooldown_hours int null`, `limit_count int null` + `limit_period` (`day`, `week`, `month`), `weekend_only bool`, `requires jsonb` (e.g. `{"token":"cheat_meal"}`, `{"rank_level":6}`, `{"streak":7}`), `active bool`, `sort`, `created_at`.
- `life_purchases`: `id`, `item_id`, `price_paid`, `discount_pct`, `bought_at`, `status` (`ready`, `active`, `used`, `refunded`, `expired`), `started_at null`, `ends_at null`, `used_at null`, `linked_type null`, `linked_id null` (e.g. a meal), `note`.
- `life_inventory`: `id`, `kind` (`token`, `cosmetic`, `power`), `key` (e.g. `cheat_meal`, `streak_shield`, `ring_skin_gold`), `qty`, `source` (`purchase`, `loot`, `reward`), `acquired_at`, `used_at null`.

### P6.3 Seed catalog
Seed from the Bible `bank.items`, plus the rows marked **NEW** (requested by Gabriel). Keep it editable in Settings.

| Tier | Item | Price | Rules | Description shown |
|---|---|---|---|---|
| Quick | 30 min YouTube / scrolling | 100 | timed 30 min, max 2/day | "Guilt-free scroll. Timer starts when you tap Use." |
| Quick | One episode | 150 | timed 45 min | "One episode. Not two." |
| Quick | 1h gaming | 200 | timed 60 min | "One hour on the console." |
| Quick | **2h gaming** (NEW) | 400 | timed 120 min, max 1/day | "A real session." |
| Quick | Movie or 2h of a show | 300 | timed 120 min | "Pick it before you buy it." |
| Quick | **Dessert / treat** (NEW) | 150 | real money, max 2/week, doesn't break Diet 100% when redeemed on a meal | "One sweet thing, logged." |
| Quick | Sleep in to 08:00 | 400 | weekend only, max 1/week, protects the morning streak that day | "The alarm can wait." |
| Mid | Cheat meal | 200 | **requires a cheat meal token** (7 clean days), max 1 per 7 days, real money | "Earned, not stolen. Keeps Diet 100%." |
| Mid | Pool night, 3h | 400 | real money, timed 180 | "Three hours at the table." |
| Mid | Thai massage, 1h | 500 | real money | "Recovery counts." |
| Mid | Beach afternoon off | 600 | timed 240, not on Mon-Fri before 12:00 | "Afternoon off at the beach." |
| Mid | **Half day off** (NEW) | 1,000 | timed 300, max 1/week, the 5 and the outreach blocks are paused for the afternoon without Heat | "Half a day, no guilt." |
| Mid | Gear item | 1,000 | real money, Fun Vault | "Something for the arsenal." |
| Big | Spa day | 1,500 | real money | "Full reset." |
| Big | Rest Day Pass | 1,500 | max 1/week, no habits that day, streak protected, no Heat | "A day with no checklist." |
| Big | Full day off | 2,500 | max 1/2 weeks | "A whole day. Plan it." |
| Big | Island day trip | 4,000 | real money; −50% after the legendary quest (Bible) | "Phi Phi, Koh Yao, pick one." |
| Big | Weekend away | 8,000 | real money | "Two days off the island." |
| Big | New tech | 10,000 | real money, Fun Vault | "The upgrade you've been eyeing." |
| Power | Mission reroll | 20 | max 2/day (Bible generator) | "Swap a live mission." |
| Power | **Skip one of the 5** (NEW) | 250 | max 1/week; the skipped item counts as done for the ring, with no points | "Drop one, keep the streak." |
| Power | **Streak shield** (NEW) | 800 | max 1 per 14 days, held in the inventory, auto-used on the next missed core day: streak kept, Heat still +1 | "Insurance for a bad day." |
| Power | **Loot key** (NEW) | 250 | opens one chest (P12) | "Feeling lucky?" |
| Cosmetic | Ring skins (Gold, Neon, Carbon) | 500 / 1,000 / 2,000 | permanent | "Changes how your rings look." |
| Cosmetic | Titles under your name | 300-1,500 | permanent | "Wear it." |

"Real money" items show the estimated THB cost, and the buy flow asks to confirm "Fun Vault has it". **The app never moves money** (Bible).

### P6.4 Screen `/shop`
1. **Header:** balance as a `Counter` at 56px in gold, then `+340 today · −600 this week`, and a Heat badge. At Heat ≥3, a red banner says "Shop locked — cool your Heat (Lay Low mission)" and every tier except Power is greyed (Bible: `locked_at_heat 3`).
2. **Goal bar:** one pinned item. It shows the item name, a progress bar from balance to price, "740 to go · about 1.5 perfect days" (computed from the 14-day average daily earn), and a "Change goal" link.
3. **Deal of the day:** one random Quick or Mid item at −20%, rotating at 00:00 and seeded per day. Real-money items are excluded.
4. **Segmented tabs: Shop · Inventory · History.**
5. **Shop grid** (2 columns on mobile, 3 on desktop), with sections Quick / Mid / Big / Power / Cosmetic and filter chips by category.
   - Each card shows the icon/image, name, price (with a strikethrough if discounted) and one of these states:
     - **Affordable:** a gold "Buy" pill.
     - **Not yet:** "620 to go" + a mini progress bar.
     - **Cooldown:** "Available in 2d 4h" (a live countdown).
     - **Limit reached:** "1/1 this week".
     - **Locked:** a lock icon + reason ("Needs 7 clean days", "Commander rank", "Heat 3").
   - Each card also shows a counter: "Bought 4× · last 3 days ago".
6. **Item sheet:** large icon/image, description, rules as a checklist (✓ cooldown ok, ✓ limit ok, ✗ needs token), price in perfect days ("≈ 0.4 perfect days"), real-money cost, times bought, and the Buy button.
7. **Buy flow:** `HoldButton` "Hold to buy" (800 ms, the ring fills, GSAP).
   - On release, the server transaction checks the balance, rules and Heat, writes the `spend` ledger row and the purchase. Then the celebration "UNLOCKED" (SplitText) with the item, the balance counter rolling down, and a sound.
   - The item lands in the **Inventory** as `ready`.
   - "Undo" is available for 5 minutes while unused (`refund`).
8. **Inventory:**
   - **Ready:** each reward has a "Use now" button.
     - Timed rewards then become **Active** with a big countdown (also shown as a pill on Today and the Lock Screen through push at the end: "Gaming time's up. Back to the Five.").
     - The cheat meal opens the meal picker to link it.
   - **Active:** the running timers.
   - **Tokens:** cheat meal tokens, streak shields, loot keys.
   - **Cosmetics:** equip/unequip.
9. **History:**
   - The list of purchases with status.
   - A weekly chart of earned vs spent (two bars per week, gold vs red).
   - A **dopamine cost** table: points spent per category this month (Bible: "Rewards are logged when spent so the dashboard shows what dopamine cost").
   - The spend/earn ratio with a soft warning above 70%.

### P6.5 Settings → Shop (management)
CRUD on items with every field from P6.2, archive instead of delete, drag to sort, and a duplicate action. A price change never affects past purchases.

### P6.6 Discounts (Bible)
- Rank Commander (level 6): −10% on Big.
- Legendary quest: −50% on Island day trip.
- Deal of the day: −20%.

Discounts don't stack; the best one applies. Show the original price struck through.

### P6.7 API and tests
- `GET /api/lifesium/shop` (items with computed state for now), `POST /api/lifesium/shop/:key/buy`, `POST /api/lifesium/purchases/:id/use`, `POST /api/lifesium/purchases/:id/refund`, `GET /api/lifesium/wallet?from&to`.
- Buying runs `SELECT … FOR UPDATE` on a wallet row (or an advisory lock) so two taps can't overspend.
- `tests/shop.test.ts` must cover: insufficient balance, cooldown, limit per period, weekend only, the token requirement, Heat lock, refund window, the timed-reward end, concurrent buys, discount precedence, and the ledger backfill equal to the old totals.

---

## P7 — History (the day, the month, the character)

Route `/history`, reachable from Me and from the week strip. Segmented tabs: **Day · Month · Character · Photos**. On desktop, the list is on the left and the detail on the right.

### P7.1 Day
- Swipe left/right (Draggable) or arrows to change the day, plus a date picker.
- Header: final rings (static), Day executed %, a "Counted / Not counted" badge, points earned / spent / net, Heat change (+1/−1), and streak after the day.
- **The story of the day:** a vertical timeline replaying everything that happened, at its time:
  - ticked items (with their photo);
  - the workout card (type, duration, volume, satisfaction, PRs);
  - the meal strip (the slot states);
  - water;
  - missions completed/expired;
  - purchases and rewards used;
  - loot opened;
  - level-ups and badges;
  - people met (P10);
  - business tasks done and DMs sent.
- **Photos of the day:** a grid, each photo captioned with the item and time. Tap → full screen viewer (swipe between photos, the vision verdict, a link to the item).
- **Day review:** the written review (`day_review` habit, editable here) plus a 3-line auto summary (template text from the data; no AI call needed).

### P7.2 Month
- A calendar heat map: each day is a square coloured by Day executed % (5 steps), with a tiny photo thumbnail when the day has one (toggle). Tap → Day.
- **Month stats:**
  - perfect days, average %, best streak;
  - points earned / spent;
  - XP gained;
  - workouts (count, minutes, average satisfaction), PRs;
  - diet adherence %, cheat meals;
  - weight start → end (delta);
  - DMs sent, sales calls, content posted;
  - skill hours by skill;
  - new places visited.

  Each stat shows the delta vs the previous month (▲▼).
- A **Month recap card** with a shareable layout (a 9:16 export as PNG through the canvas), containing the month's top 6 photos + 4 key numbers.

### P7.3 Character
- Avatar, codename, level, rank title, XP bar to the next rank (Bible ranks), and season / chapter.
- **Stats radar** with the 7 Bible stats (STR, END, DSC, INF, TRD, MND, CFT), this week vs last week overlaid. Each stat's value = a rolling 28-day score from the logs that feed it (Bible `character.stats.feeds`).
- **Skills:** a list with rank name, hours, a progress bar to the next threshold (Bible: 10/50/150/400 h) and this week's minutes.
- **Campaigns:** 5 cards with goal, deadline, progress and trend.
- **Records:** best day, longest streak, PRs, heaviest volume, longest swim, most DMs in a day.
- **Badges:** a grid with earned ones in colour and locked ones as silhouettes with their condition (Bible `badges`).
- **Possessions** (P10).
- **Lifetime totals:** perfect days, workouts, hours trained, meals on plan, points earned, points spent.

### P7.4 Photos
All life captures with sticky day headers, filters (All / Training / Food / Missions / Business / People / Physique / Memories), and the full screen viewer.

### P7.5 Every photo belongs to something
- Add `day date`, `mission_id`, `workout_id`, `meal_id`, `habit_log_id`, `day_action_id`, `purchase_id`, `person_id` (nullable) to `life_captures`. Backfill from `used_for`.
- Capture from the dock: after the shot, a "What is this for?" sheet lists today's open items as chips (the 5, meals, the active workout, live missions), plus **New workout**, **Person I met** and **Just a memory**. One tap links it.
- When an item is done with a photo, **that photo becomes the item's image everywhere** (timeline, mission card, history).
- Remove the URL-paste form from `/captures`, and redirect `/captures` to `/history?tab=photos`. `/galerie` and `/gallery` stay for Factory content and leave the LYFE navigation.

---

## P8 — Reminders

- `life_reminders`: `id`, `item_type`, `item_id`, `fire_at`, `title`, `body`, `url` (deep link), `sent_at`, `cancelled_at`, `kind` (`item`, `schedule`, `nag`, `timer`).
- **Schedule reminders**, seeded from the Bible `reminders` (editable in Settings):
  - 06:00 wake and weigh-in;
  - water at 09/11/13/15/17;
  - DM blocks at 07:30 and 19:00;
  - 12:00 the side quest is live;
  - 18:00 open tasks;
  - 20:30 day close + Plan tomorrow;
  - 20:45 screens down.
- **Item reminders:** every timed item (the 5, meals, the workout, missions with a deadline) gets a reminder at its time. Its offset is set per item with one tap on the bell (0 / −10 / −30 / −60 min). Ticking the item cancels the reminder.
- **Nags:** meals still pending 3h after their time; the 5 at 18:00 ("2 of 5 left · 140 pts on the table"); the plan not locked at 21:00.
- **Timer pushes:** rest timer end (app in background), shop reward time's up, drop expiring in 15 min.
- The worker (Render worker service) checks every minute for due reminders and sends them through `lib/lifesium/push.ts`. Tapping one opens the deep link. Respect quiet hours (default 21:00-05:45, aligned with lights out; editable).
- Me → Settings → Notifications: a toggle per kind, quiet hours, and a "Send test notification" button.
- **Blocked on Gabriel:**
  1. Generate the keys with `npx web-push generate-vapid-keys`.
  2. Set `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` in Render (web **and** worker).
  3. Open the installed PWA and tap Enable.

  Write these exact steps in `DEPLOY.md`. P8 isn't done until a test push reaches the iPhone. Note: iOS web push has no action buttons, so tapping opens the item.

---

## P9 — Mission names and images

### P9.1 Rules
- The **title** is a game name of 1-3 words, punchy, verb or object. The **objective** goes in the subtitle (the current `title_seed`, kept as is). The giver is shown as an avatar chip, never in the title.
- Never `·`, never "Day One", never a generic fallback. `proposeMission` must refuse a mission without a title (remove `"The Next Move"`).
- Add `title`, `image_key` and `icon` fields to every template in `migration/data/lifesium-content.json`, keeping the `key`s. A seed script updates `life_challenge_templates`, and the missions copy the title + image.

### P9.2 Daily missions
| key | Title | Subtitle | Art |
|---|---|---|---|
| morning | **Dawn Protocol** | Bed, scale, first light, first task before 07:00 | phuket-day-night |
| deep-work | **Deep Cut** | 60 protected minutes on one money task | focused-work |
| movement | **Iron Hour** | Train and log it | gym-curl |
| fuel | **Clean Fuel** | Every meal eaten as planned | meal-prep |

### P9.3 The 63 templates
`image_key` = a file in `public/lifesium/missions/` (without extension), or `icon:<lucide-name>` → an `IconTile` in the category colour. **No guessing from the domain anymore.** Remove `ART_BY_DOMAIN` and `ART_BY_PLACE` from `missions.ts`.

| key | Title | image_key |
|---|---|---|
| dm_blitz_100 | Hundred Hands | focused-work |
| dm_blitz_50 | Café Blitz | wecafe |
| cold_drop_10 | Cold Drop | icon:zap |
| sales_calls_3 | Triple Threat | coffee-conversation |
| book_call | Get the Meeting | icon:calendar-check |
| send_proposal | On Paper | icon:file-signature |
| follow_up_chain | No Lead Left | icon:repeat |
| icp_list_50 | Target Practice | icon:crosshair |
| pipeline_30 | Loaded Pipeline | icon:list-checks |
| handle_objection | Comeback Line | icon:message-square-quote |
| mentor_report | Debrief | icon:send |
| weekly_plan | War Room | icon:map |
| cover_job_day | Day Shift | focused-work |
| ship_automation | Ship It | icon:workflow |
| ship_code | Commit | icon:git-commit |
| invoice_sent | Get Paid | icon:receipt |
| post_today | Go Live | icon:radio |
| carousel_day | Same-Day Drop | icon:gallery-horizontal |
| reels_batch_10 | Reel Factory | icon:clapperboard |
| youtube_video | Long Form | icon:youtube |
| office_content_day | Studio Day | icon:video |
| english_audience | Mic Check | icon:mic |
| hot_take | Hot Take | icon:flame |
| pullup_record | Bar Raiser | gym-interior |
| swim_30 | Thirty Laps | nai-harn-pool |
| swim_sea | Open Water | nai-harn-bay |
| muay_thai_rounds | Five Rounds | gym-interior |
| lift_heavy | Heavy Metal | gym-curl |
| gym_pr | New Record | gym-curl |
| cardio_200 | Burn Before Breakfast | gym-runner |
| ride_20k | Island Loop | phuket-bike-route |
| run_5k | Five K | gym-runner |
| sunset_run | Chase the Sun | nai-harn-bay |
| physique_check | Mirror Check | icon:scan-face |
| diet_perfect_week | Clean Seven | meal-prep |
| mobility_15 | Loosen Up | icon:stretch-horizontal |
| no_music_workout | Silent Set | gym-interior |
| paper_hour | Analog Hour | icon:notebook-pen |
| no_tv_day | Blackout | icon:tv-minimal |
| cold_shower | Ice Water | phuket-cold-plunge |
| sauna_session | Heat Room | spa |
| cold_plunge | The Plunge | phuket-cold-plunge |
| first_light | First Light | phuket-day-night |
| lights_out_x3 | Lights Out ×3 | icon:moon |
| breath_10 | Ten Breaths | spa |
| lay_low | Lay Low | 7-eleven-night |
| no_phone_walk | Ghost Walk | phuket-old-town |
| talk_stranger | Open Line | coffee-conversation |
| approach | Say Hello | coffee-conversation |
| network_event | Work the Room | central-phuket |
| intro_request | Warm Intro | icon:handshake |
| call_family | Call Home | icon:phone |
| say_no | Hard No | icon:hand |
| walk_new_spot | New Turf | wecafe |
| cowork_session | Outbound Outpost | focused-work |
| beach_hour | Offline Shore | nai-harn-bay |
| push_up_drop | Drop and Give 30 | gym-interior |
| read_30 | Thirty Pages | icon:book-open |
| skill_block | Skill Forge | icon:hammer |
| teach_one | Teach Back | icon:presentation |
| bank_snapshot | Balance Check | icon:landmark |
| no_spend_day | Zero Day | icon:wallet |
| savings_transfer | Stack It | icon:piggy-bank |

- Story missions (18) and campaign missions: apply the same rules and write the old → new table to `docs/lyfe-mission-renames.md` for Gabriel's review **before** seeding them.
- `npm run validate:mission-art` fails if a template has no `title`/`image_key`, a file is missing, or a lucide icon name doesn't exist.
- List every `icon:` template in `docs/lyfe-missing-art.md` (photos Gabriel can supply later; replacing the key is enough).
- Mission card: the art (or IconTile) at 16:9, rarity border colour, title 20px, subtitle, reward `+60 ◆ · +120 XP`, timer, giver chip. Once done, the card shows **Gabriel's proof photo** instead of the art, with a ✓ stamp.

---

## P10 — Skills, people, business inside the day, possessions

### P10.1 Skills
- Migrate `life_skills.hours INT` → `minutes INT` (×60), and `life_skill_logs.hours` → `minutes`.
- Skills = Bible `skills.items` (pool, swimming, muay_thai, on_camera_english, sales, ai_building, video_editing, thai, driving) **plus 2 new ones** (overrides the Bible: Gabriel asked for them):
  - `english`: "English", ranks Beginner / Conversational / Fluent / Native-like. Logs: lesson, podcast, conversation, writing, on-camera.
  - `content`: "Content creation", ranks Poster / Creator / Producer / Media House. Logs: script, shoot, edit, post.
  - `networking`: "Network", ranks Stranger / Connector / Insider / Kingmaker. Logs: people met, events, intros.

  Keep `on_camera_english` as a separate skill (Bible); an "on-camera" English log feeds both.
- Points: 10 per hour, pro rata (Bible `hour_pts`), and the rank-up rewards 200/500/1500/4000 at 10/50/150/400 h.
- **Quick log sheet** (from Capture → "Skill time" and the timeline "+"): skill (big chips, recent first), duration (15/30/45/60/90 + a live timer option), type, an optional note/photo. Under 10 seconds.
- **Auto logs:**
  - a Factory piece reaching `posted` → content 30 min + INF;
  - a reel batch → content;
  - a finished Muay Thai / swim workout → its skill;
  - a sales call held → sales;
  - a meeting logged → networking.

### P10.2 People met (side quest "meeting people")
- `life_people`: `id`, `name`, `met_at`, `place_id`, `context` (event, café, gym, intro, online), `note`, `photo_capture_id`, `follow_up_on date null`, `business_client_id null`.
- Log sheet: name, where (map place or free text), one line, optional photo, a toggle **"Potential client"**. That toggle creates a prospect in Business OS (`/clients`, status prospect) in one tap: **meeting people feeds acquisition**.
- Reward: +20 pts, networking skill, TRD or INF. A follow-up date creates a timeline item + reminder that day.
- The `talk_stranger`, `approach`, `network_event` and `intro_request` missions complete from a people log.

### P10.3 Business tasks live in the day
- Factory tasks due today, and the ones picked in P3, show in the Today timeline with their client/project name. Ticking them in LYFE completes them in Business OS, and completing them in `/tasks` ticks them in LYFE (shared `completeMissionsLinkedTo` pattern).
- **Acquisition first:** tasks tagged acquisition (prospecting, outreach, call, proposal, follow-up) are sorted to the top of the suggestions, carry an EMPIRE/TRD tag, and earn the Bible values (`outbound_dms_100` 50 with 15 per 25, `sales_call_held` 50, `client_closed` 500).
- A DM counter card (+5 / +25) feeds `outbound_dms_100`.
- The Tinkerer tax is visible: a "Building time" log on internal tooling shows "−50 ◆/h (Tinkerer)" until client 5 (Bible).

### P10.4 Possessions (house, vehicle, gear)
- `life_assets`: `id`, `kind` (`house`, `vehicle`, `gear`), `tier int`, `name`, `description`, `image_url`, `unlock` jsonb (rank level / side mission / shop purchase), `acquired_at null`, `is_real bool` (a real-life item vs a cosmetic).
- Seed **only what the Bible defines**:
  - House = Safehouse 1 (the apartment, rank 1), Safehouse 2 (the office, rank 4), Safehouse 3 (a better apartment, rank 7).
  - Vehicle: the tier 1 placeholder "Scooter (to confirm)", plus the side mission `thai_license` unlocking "Legal on the road".
  - Gear: empty.

  Every other tier is **asked from Gabriel**.
- Me → Assets: 3 rows with a horizontal carousel of tiers. The current tier is lit and the next tier shows its unlock condition + progress. A real purchase in life can be logged as "Acquired" with a photo, which fires a celebration and a +XP reward set per tier.

---

## P11 — Map and missions (light touch)
- The Map keeps LOT28. Mission pins use the P9 icon/art. Live drops (P12) pulse on the map with their timer.
- Tapping a mission pin opens the P9 mission card sheet (Start / Navigate / Capture proof).

---

## P12 — Surprises: drops, loot, chests, unlocks, real Heat

### P12.1 Heat (replace the stub)
- `lib/lifesium/heat.ts` reads/writes `life_heat_events`.
- At day close (the worker, at 23:59 Bangkok): +1 if not all core habits are done (Bible `perfect_day` definition) and −1 if they are. Also +1 for a broken No-Go rule, a missed OLYMPIAN checkpoint, or MERCENARY overtime (Bible). Clamp to 0-5.
- Effects:
  - ≥3 locks the shop (except Power);
  - 5 = **Busted**: the multiplier resets to 1, and a redemption mission from "officer" asks for 3 perfect days in a row (500 pts).
  - A Rest Day Pass or Sleep in prevents the +1 for that day.
- UI: flames in the top bar (0-5), a Heat sheet explaining why it moved, and a red vignette at Heat 4-5.

### P12.2 Side quest generator (Bible `generator`)
- Daily roll at 12:00 with 3 always live and 1 featured, respawning on completion.
- The formula is Template × Location × Modifier × Condition, with the Bible rarities (60/25/12/3 → 30/75/150/400 pts), the weighting rules (campaign-aware, Heat-aware, unvisited places first), the safety rules (sea, UV, after lights out), no repeat (place 14 d, template 3 d), and chains (3 completions at the same place → an encounter).
- Reroll costs 20 (Shop Power item). A skip is free and respawns after 2h.

### P12.3 Timed drops (the challenges that appear at different times)
- On top of the generator, 1-2 **drops** per day appear at a random time between 08:00 and 20:00. They're never during quiet hours or a calendar event, and never within 90 min of each other.
- Each drop has a short timer (15 min-3 h by rarity) and a push notification: "⚡ DROP · Cold Drop · 10 DMs in 15 min · +75". It goes to the top of Today and pulses on the map if it's location-based.
- Drop pool, built from templates marked `drop: true`:
  - `cold_drop_10`, `push_up_drop`, `follow_up_chain`, `hot_take`, `no_phone_walk`, `breath_10`, `intro_request`;
  - "speak English for your next call";
  - "film one reel where you are now";
  - "send 10 DMs before the timer ends".
- Accept within 10 min or it vanishes (it shows as "missed" in History, with no penalty).
- Seed the drop times per day (`life_drop_schedule`) when the day is planned, so it can't be farmed by reloading.

### P12.4 Loot
- Every completed item rolls `life_loot_rolls` (seeded by item id + day): 85% nothing, 11% small bonus (+10-30 pts), 3% rare (a loot key or a streak shield), 0.9% epic (a cosmetic), 0.1% legendary (a −50% coupon on a Big shop item).
- Rank Captain doubles the legendary odds (Bible `legendary_chance_x`).
- A win → a small chest bounces into the top bar; tap → the chest-open celebration (Physics2D confetti in the rarity colour, a sound by rarity).

### P12.5 Chests and streak unlocks
- **Day chest:** Day executed = 100% → a chest at day close (guaranteed +50 pts + one loot roll at boosted odds).
- **Weekly chest:** 5+ counted days in a week → a chest on Sunday 20:30.
- **Streak milestones** (perfect days 3, 7, 14, 30, 60, 90) unlock, in order:
  1. a title;
  2. ring skin Neon;
  3. an Epic special challenge (multi-day, e.g. "7 days, 700 DMs");
  4. ring skin Gold;
  5. a Legendary special challenge;
  6. the "Never Busted" path.
- **Special challenges:** multi-day missions with a progress bar, unlocked only by milestones or legendary loot, worth 400-1,500 pts. Seed 6 from the existing templates scaled up (e.g. Clean Seven, Hundred Hands ×5 days, Thirty Laps ×10).
- **Collection** (Me → Collection): every unlockable as a card (title, skin, special challenge, badge, asset), with locked ones as silhouettes showing a hint ("Reach a 14-day streak").

### P12.6 Tests
Heat transitions and clamps, Busted reset, the shop lock, a seeded loot roll being deterministic, drop scheduling respecting quiet hours/calendar/spacing, chest grants, and the milestone unlock order.

---

## P13 — Campaign menu (open-world mission select)

Gabriel wants to open his campaigns the way you open the story menu of an open-world crime game: full-screen key art, a big menu, missions to pick and track. The feel is **genre-inspired, 100% original**: no Rockstar names, logos, fonts (no Pricedown), UI copies or art. Use Anton (already loaded in `app/layout.tsx`) for the display type.

### P13.1 The hierarchy (everything is linked)
```
CAMPAIGN  (EMPIRE, ICON, OLYMPIAN, MERCENARY, IRON DISCIPLINE)       ← the why, multi-month
  └─ MISSION                                                          ← a result with a finish line
       kinds: milestone (one-off: "First Blood")
              operation (long metric: "Send 10,000 DMs", "82 kg by January")
              boss (season boss: "$10k month")
       └─ OBJECTIVES (optional checklist inside a mission)
       └─ TASKS  (daily items assigned to the mission: the 5, habits, business tasks,
                  workouts, meals, skill logs, DM counter, people met…)
SIDE JOBS (not in the main story): side missions + masteries ("Pool Master: 100 h of pool")
```
- Bible rule: "Every mission, habit and side quest belongs to exactly one campaign." Side jobs also carry a campaign key (for points and stats), but they're **shown** in their own Side Jobs menu.
- A task belongs to one campaign (required) and to at most one mission (optional). Doing the task moves the mission's metric, the mission moves the campaign, and the campaign shows on Today.

### P13.2 Data (`migration/add-lifesium-campaign-menu.js`, idempotent)
- `life_campaigns` (exists): add `kind` (`main`, `always_on`), `color`, `art_key`, `tagline`, `sort`.
- `life_campaign_missions`:
  - `id`, `key unique`, `campaign_key`, `kind` (`milestone`, `operation`, `boss`, `side`, `mastery`), `title`, `tagline`, `brief`, `season_key null`, `chapter_key null`, `art_key`, `giver_key null`, `sort`;
  - `status` (`locked`, `available`, `active`, `complete`, `failed`, `abandoned`), `unlock jsonb` (`{"after":"empire_first_contact"}`, `{"rank_level":4}`, `{"season":"s2"}`, `{"side_mission":"regular"}`);
  - `metric jsonb null`: `{source, agg: sum|latest|avg7|count|max, target, unit, direction: up|down, start_value, counted_from}`;
  - `deadline date null`, `reward_pts`, `reward_xp`, `badge_key null`, `unlocks jsonb null`, `tracked bool default false`, `medal` (`bronze`, `silver`, `gold` null), `started_at`, `completed_at`, `failed_at`, `source` (`bible`, `gabriel`, `generated`).
- `life_mission_objectives`: `id`, `mission_id`, `label`, `metric jsonb null` (or manual), `done_at null`, `sort`.
- `life_mission_links`: `mission_id`, `item_type` (`day_action`, `habit`, `business_task`, `workout`, `meal`, `skill_log`, `dm_log`, `person`, `value_asset`, `capture`), `item_id`, `auto bool`, `created_at`, primary key (`item_type`, `item_id`) so an item has one mission.
- `life_mission_rules` (auto-assignment): `id`, `mission_id`, `item_type`, `filter jsonb` (e.g. `{"habit_key":"weigh_in"}`, `{"task_tag":"acquisition"}`, `{"skill_key":"pool"}`), `priority`.
- `life_mission_progress`: `id`, `mission_id`, `at`, `day`, `delta numeric`, `value_after numeric`, `source_type`, `source_id`, `note`, `capture_id null`. This is the history of the metric.
- `life_value_assets`: `id`, `title`, `type` (`lead_magnet`, `case_study`, `template`, `sop`, `demo_video`, `automation_demo`, `guide`, `other`), `url null`, `capture_id null`, `shipped_at`, `factory_piece_id null`.
- Add every table to `db/factory-tables.json`.

### P13.3 Metric registry (`lib/lifesium/metrics.ts`)
There's one function per source, and each returns the current value for a mission:
- `dms_sent` (DM counter, P10.3), `sales_calls_held`, `clients_closed`, `revenue_month_usd` (Business OS), `value_assets` (count of `life_value_assets`);
- `ig_videos_posted` (the "Video posted on Instagram" checks + Factory Instagram video pieces at `posted`, deduplicated), `streak:<habit_key>` (consecutive days, plus the best streak), `pieces_posted` (Factory pieces at `posted`), `ig_followers` (existing Instagram analytics, or a manual entry when missing);
- `weight_kg` (P4 body metrics, `avg7`, direction down), `body_fat_pct`, `diet_100_days`, `workouts_count`;
- `skill_minutes:<skill_key>`, `applications_sent`, `interviews`, `people_met`, `places_visited`, `streak_morning`, `streak_perfect`;
- `manual` (a counter Gabriel logs by hand).

**Pace engine:**
- `required_per_day = remaining / days_left`;
- `actual_per_day` = the 14-day rate;
- the status is `ahead`, `on_pace` (within 10%) or `behind`;
- `projected_date` = today + remaining / actual rate.

Missions without a deadline show only the projection ("at your pace: Mar 14").

When a mission's metric reaches its target, the mission completes in one transaction: the status, the medal, the reward (ledger + XP, once, idempotent), the badge, the unlocks, and the celebration event.

**Medals:**
- bronze = completed;
- silver = before the deadline;
- gold = with ≥15% of the time window left.

A mission without a deadline gets bronze only.

### P13.4 Seed content
Build it from the Bible `campaigns` + `campaign_missions` + `side_missions` + `skills` + `badges`, then add the missions **Gabriel gave** (`source: "gabriel"`). Titles follow the P9 rules.

**EMPIRE**: main, gold, tagline "Build the company. $1M a year."
| Mission | Kind | Metric / target | Deadline | Reward |
|---|---|---|---|---|
| **Ten Thousand Doors** | operation | `dms_sent` sum ≥ 10,000, counted from the LOT30 deploy | none (projection at the Bible pace of 100/day) | 2,000 pts + badge "Ten Thousand Doors" |
| **The Fifty** | operation | `value_assets` count ≥ 50 (lead magnets, case studies, templates, SOPs, demos) | none | 1,500 pts |
| Bible S1 → S4 | milestone/boss | Name the Empire, The Offer, Open the Office, First Contact (`sales_calls_held` 10), First Blood (`clients_closed` 1), **Boss: $10k month**, Ten Deep, Recurring, The Crew Runs It, Price Up, Company Formed, **Boss: $40k month**, **Boss: $83k month** | season dates | Bible rewards |

**ICON**: the content creator campaign. Main, violet, tagline "100k followers. $100k a month from it."
| Mission | Kind | Metric / target | Deadline | Reward |
|---|---|---|---|---|
| **Omni Presence** (Gabriel) | operation | `ig_videos_posted` sum ≥ 300 | none (projection at the Bible pace of 5 reels/day) | 3,000 pts + badge "Omni Presence" |
| Bible missions | milestone/boss | The Bible's 12 missions, with metrics `pieces_posted` (Signal Threshold 100), `ig_followers` (20k / 30k / 50k / 75k / 100k) and `ig_revenue_month_usd` | Bible | Bible |

**Omni Presence progresses every time Gabriel checks a video as posted:**
- A "Video posted on Instagram" `CheckRow` in the timeline (under the `reels_5` habit, Bible) gives **+1 per check**: 5 reels = 5 checks = +5 on the mission, with the "+1" flying into the mission's HUD counter.
- A Factory piece reaching `posted` with platform Instagram + a video format also gives +1, deduplicated by piece id, so a reel ticked in LYFE *and* posted in Factory counts once. Link the check to the piece when one exists.
- Unchecking within the same day removes the +1. The progress log keeps one row per video with its optional link/screenshot.
- The milestone cards show along the way: 50 / 100 / 150 / 200 / 250 → small "Checkpoint" celebrations, then 300 → Mission Complete.

**OLYMPIAN**: main, green, tagline "82 kg at 8%."
| Mission | Kind | Metric / target | Deadline | Reward |
|---|---|---|---|---|
| **Eighty-Two** | operation | `weight_kg` avg7 ≤ 82.0, start 89.5 (Bible), direction down | **2027-01-31** (Gabriel) | 3,000 pts |
| Weekly Weigh-in, Monthly Check, Clean Week, Golden Hour | milestone (repeatable weekly/monthly as the Bible says) | | | Bible |
| **Boss: The Photoshoot** | boss | 82 kg + 8% body fat, filmed | 2027-02-28 (Bible S2 boss) | 10,000 |

Note in the UI: Eighty-Two (Jan 31) is the weight finish line, and the Boss (Feb 28) is the photoshoot at 8%.

**MERCENARY**: main, blue, tagline "Land the contract."
- The Bible's 6 missions (Profiles Live → Contract Signed). Deadline 2027-01-15, with `deadline_confirm` kept (ask Gabriel).

**IRON DISCIPLINE**: always on, red, tagline "The morning protocol, forever."
- Missions from the Bible badges/streaks: First Light (7-day morning streak), Iron Month (30), Ghost (30 days No-Go clean), Hydrated (30 days 3 L), Never Busted (90 days).
- Metrics: `streak_morning`, `streak_perfect` and the habit counts.

**SIDE JOBS** (separate menu)
- **Pool Master** (Gabriel): `skill_minutes:pool` ≥ 6,000 (100 h). Campaign `iron_discipline` (the Bible files pool under the `regular` side mission). It unlocks the title "Pool Master" and a pool-hall map encounter. Reward 2,000 pts.
  - Sub-objectives = the Bible pool ranks: Novice 10 h, Hustler 50 h, then **Master 100 h** (Gabriel's finish line, overrides the Bible), with Shark at 150 h and Legend at 400 h staying as post-game ranks.
- The Bible side missions: Thai Driving License (checklist), Company Formation (the 4-stage heist from `lifesium-campaign.json` → objectives), The Safehouse, The Sauna, Regular, Clean House (repeatable), The Batch (repeatable), YouTube Pilot, Case File.
- **AURA** (Gabriel): a private streak side job about semen retention. Campaign `iron_discipline`, kind `side`, metric `streak:aura` (consecutive days held).
  - **Daily check:** one discreet row in the evening block, "Aura · held today?", with ✓ Held / ✗ Reset. A held day extends the streak (+10 pts, DSC, 1 tap). A reset sets the current streak to 0 (no point loss) and keeps the **best streak**.
  - **Objectives (tiers):** 7 / 30 / 90 days, each with a reward (300 / 1,000 / 3,000 pts) and a title unlocked at 90 ("Aura"). The tiers are editable, so **confirm them with Gabriel**.
  - **Screen:** a big streak number, the best streak, a 90-day calendar (held green / reset dark), and the current tier progress ring.
  - **Privacy (mandatory):** notifications and the Lock Screen only ever say "Aura". It never appears in the shareable Month recap, never needs a photo proof, is hidden from the desktop context panel unless opened, and is excluded from any AI prompt / agent context.
  - **Heat:** a reset does **not** change Heat by default. There's a Settings toggle "Aura reset counts as a No-Go break" (+1 Heat, Bible No-Go rule) for Gabriel to decide.
  - **Streak missions in general:** `streak:<habit_key>` is a metric source, so Gabriel can create other streak side jobs from the editor ("New streak").
- **Mastery template:** Settings → Campaigns → "New mastery" = pick a skill + target hours, and it creates a side job like Pool Master. **Don't pre-create** masteries for other skills; Gabriel adds them.

### P13.5 Auto-assignment rules (seeded; editable)
| Item | → Mission |
|---|---|
| DM counter logs, outreach tasks | EMPIRE · Ten Thousand Doors |
| Value asset logs; Factory pieces of type lead magnet / case study | EMPIRE · The Fifty |
| Sales call held, client closed | EMPIRE · current milestone (First Contact / First Blood) |
| Weigh-in, diet 100%, meals, workouts | OLYMPIAN · Eighty-Two |
| "Video posted on Instagram" checks, Instagram video pieces posted | ICON · Omni Presence |
| Other posted pieces, carousels, tweets | ICON · current milestone |
| Aura daily check | SIDE · AURA |
| Applications, proposals, interviews | MERCENARY · current milestone |
| Morning protocol, lights out, water, No-Go | IRON DISCIPLINE · current streak mission |
| Skill log `pool` | SIDE · Pool Master |

The "current milestone" is the first `available`/`active` mission of that campaign by `sort`. Manual override: long-press any task → "Assign to mission" (a picker grouped by campaign). In P3, every pick of Tomorrow's 5 shows its mission chip, and suggestions put the tasks of **behind-pace** tracked missions first.

### P13.6 Screens

**A. Story menu: `/campaigns`**
- Entry points: tapping the Today campaigns strip or the Tracked HUD, Me → Campaigns, a "Story" button on the Map, and the desktop sidebar.
- Background `#000`. The header shows `STORY` (caption) + `SEASON 1 · ROOKIE` + `CHAPTER 1 · IRON DISCIPLINE · 12 DAYS LEFT`, with a thin bar showing season progress.
- **Mobile:** a vertical stack of 5 tall cards (aspect 4:5, full width minus 16px gutters, gap 12).
  - Each card has full-bleed key art, a bottom gradient to black, the campaign name in Anton 48px uppercase with 0.02em tracking, a tagline, and a progress bar in the campaign colour with `6/13 MISSIONS · 38%`.
  - It also shows the deadline countdown and a tracked mission line `▶ TEN THOUSAND DOORS  1,240 / 10,000`.
  - An always-on campaign shows its streak instead of a deadline.
- After the 5 cards comes a **SIDE JOBS** horizontal scroller of smaller cards (3:4), with locked side jobs shown as dark silhouettes with their unlock hint.
- **Desktop (≥1100px):** the classic open-world pause-menu layout.
  - The left 40% is a vertical text menu of campaign names (Anton 56px; unselected at 35% opacity; the selected one at 100% with a 6px colour bar on the left), with SIDE JOBS as the last entry.
  - The right 60% is the selected campaign's key art full-bleed, with an info panel at the bottom-right (goal, deadline, progress, tracked mission, `ENTER · OPEN`).
  - Keyboard: ↑/↓ select, Enter open, Esc back. A mouse wheel on the menu also selects.
- **Motion (GSAP):**
  - Selection change crossfades the art (0.35s) with a slow Ken Burns zoom (1.0 → 1.06 over 12s, looping yoyo).
  - The name reveals with SplitText chars (stagger 0.02).
  - The numbers use ScrambleText on first show.
  - Opening a card uses `Flip` to expand it into the campaign hero.
  - There's a menu tick sound on selection and a confirm sound on open (the Kenney pack).

**B. Campaign screen: `/campaigns/[key]`**
- **Hero:** 45dvh key art with parallax on scroll, the name (Anton 56), the goal sentence, a deadline chip, the overall progress (completed missions + operation weights), and the current season/chapter.
- **Tab menu** (sticky, uppercase Anton 18, underline in the campaign colour; on desktop Q/E switch tabs): **MISSIONS · OPERATIONS · TASKS · STATS · REWARDS**.
- **MISSIONS:** grouped by season → chapter headers (`S1 · ROOKIE`, `CHAPTER 2 · FIRST BLOOD`).
  - Each row (64px) has a status glyph (lock / hollow dot available / ▶ active / ✓ complete / medal colour), the title in uppercase Anton 20, a one-line brief, a reward `+1,000 ◆`, and a deadline chip.
  - Locked rows are at 40% opacity with their unlock condition ("After FIRST CONTACT").
  - **Boss** rows get a red `BOSS` tag, their own art strip and a taller row.
  - Failed missions show a red ✗ and a "Retry" action.
- **OPERATIONS:** one big card per operation.
  - Each card shows the art strip, the title, `1,240 / 10,000 DMs` (big number + unit), and a progress bar with the pace marker (where you should be today).
  - It shows the pace line `Need 98/day · Doing 64/day · BEHIND`, the projection `At this pace: Jun 12`, a 30-day sparkline, and a `+ LOG` button for manual/value-asset sources.
- **TASKS:** everything assigned to this campaign for today and this week, grouped by mission, tickable here (same `CheckRow`). Unassigned campaign items sit in an "Unassigned" bucket with an Assign action. There's also an `ADD TO TOMORROW'S 5` action.
- **STATS:**
  - points and XP earned in this campaign per week (bars, last 12 weeks);
  - time invested (hours);
  - missions completed vs total;
  - the Bible stats it feeds (EMPIRE → TRD/CFT, ICON → INF, OLYMPIAN → STR/END/DSC, MERCENARY → TRD, IRON → DSC/MND);
  - its share of the Day executed.
- **REWARDS:** badges earned/locked, unlocks (locations, cast, shop discounts, titles), and the next 3 upcoming rewards with their condition.

**C. Mission detail** (a 92% sheet on mobile; the right panel on desktop)
- 16:9 art (or the Gabriel proof photo once complete), the giver chip, the title (Anton 32), the tagline, the brief.
- The objectives checklist, the metric block (value / target, progress bar with pace marker, pace line, projection), and the deadline countdown.
- Rewards: pts, XP, badge, unlocks, medal thresholds.
- **Assigned tasks:** today and upcoming, plus `+ ASSIGN TASK` and `+ ADD TO TOMORROW'S 5`.
- **Progress log:** the `life_mission_progress` events with photos and dates.
- **Buttons:** `TRACK` (one tracked mission per campaign, plus one global **Tracked** shown on Today), `LOG PROGRESS` (manual sources), `ABANDON` (with a confirm; not for bosses).

**D. Tracked HUD on Today** (P2, under the hero)
- A slim strip with the campaign colour bar, the mission title in uppercase, the objective `1,240 / 10,000 DMs`, a pace dot (green/amber/red) and a chevron. Tap → mission detail. Swipe it to cycle between the tracked missions of each campaign.

**E. Mission complete / failed overlays** (full screen, above everything)
- **Complete:**
  - the art blurred in the background;
  - `MISSION COMPLETE` (SplitText, Anton 64, in the campaign colour);
  - the mission title and the medal (bronze/silver/gold) dropping in with `lyfe.spring`;
  - reward counters rolling (`+1,000 ◆`, `+1,000 XP`);
  - the next unlocked mission revealed as a card sliding in ("NEW MISSION AVAILABLE");
  - a sound and a success haptic.
- **Boss defeated:** a bigger variant with `BOSS DOWN`, screen-shake 6px for 0.3s, and the season-advance card when it's the season boss.
- **Failed** (deadline passed without reaching the target): a subdued grey overlay `MISSION FAILED`, the final value vs target, and the choices **RETRY** (new deadline picker; MERCENARY overtime → Heat +1, per the Bible) or **ABANDON**.

### P13.7 Art (proper pictures)
- Files go in `public/lifesium/campaigns/<key>.jpg` (campaigns) and `public/lifesium/campaigns/missions/<mission_key>.jpg`, with the same responsive variants as the mission photos (480/960/1440 avif + webp), validated by `validate:mission-art` (extend it).
- **Style direction for the key art:** an original cinematic graphic-novel illustration, with the Phuket setting, dusk/neon light, Gabriel as the protagonist, bold silhouette, and empty space at the bottom for the title. It's one consistent series across the 5 campaigns and the side jobs.
- Write `docs/lyfe-campaign-art-prompts.md` with one image prompt per campaign, per boss, for Pool Master and for each Bible side mission (subject, setting, light, composition, 4:5 + 16:9 crops). Gabriel generates them (Higgsfield with his Soul ID likeness) and drops the files in. **Codex doesn't generate or download images.**
- Fallbacks until the art arrives (files already in the repo):
  - EMPIRE → `ranks/kingpin.jpg`;
  - ICON → `focus/neon-phuket.jpg`;
  - OLYMPIAN → `focus/gym.jpg`;
  - MERCENARY → `ranks/fixer.jpg`;
  - IRON DISCIPLINE → `focus/golden-hour.jpg`;
  - Pool Master → `missions/pool-hall.jpg`;
  - The Sauna → `missions/spa.jpg`;
  - the other side jobs → `IconTile`.

### P13.8 Editor (Me → Settings → Campaigns)
Create/edit/reorder/archive missions:
- kind, title, tagline, brief;
- the metric (source dropdown from the registry, aggregation, target, unit, direction, counted-from date);
- deadline, rewards, unlock condition (after mission / rank / season), art key, objectives, auto-assignment rules.

"New mastery" is a shortcut (skill + hours). Editing a target recomputes the status but never takes back a reward already paid.

### P13.9 API
- `GET /api/lifesium/campaigns` (extend: progress, tracked, counts), `GET /api/lifesium/campaigns/:key` (missions + operations with metric values and pace), `GET /api/lifesium/missions/:key`.
- `POST /api/lifesium/missions/:key/track`, `POST /api/lifesium/missions/:key/progress` (manual log), `POST /api/lifesium/missions/:key/abandon`, `POST /api/lifesium/missions/:key/retry`, `POST /api/lifesium/mission-links` (assign), plus the editor CRUD.
- Metric values are computed in one batched query per source (no N+1 per mission, per senior-backend) and cached for 60 s. The worker re-evaluates all active missions every 15 min and at day close.

### P13.10 Tests (`tests/campaign-menu.test.ts`)
Each metric aggregation (sum, avg7 with direction down, latest, count), the pace and projection math, unlock chains, one tracked mission per campaign, auto-assignment rule priority, a manual override beating a rule, completion paying the reward exactly once, medal thresholds, failure at the deadline, retry, the Bible seed counts (EMPIRE 13 + 2 Gabriel, ICON 12 + Omni Presence, OLYMPIAN 5 + 1, MERCENARY 6, side jobs 9 + Pool Master + AURA), an Omni Presence check counted once even when the Factory piece is also posted, an uncheck removing the +1, the Aura streak reset keeping the best streak, and Aura never appearing in recap exports or agent context.

---

## Definition of done (checked on the deployed site from Gabriel's iPhone and a 1440px desktop)

- [ ] P1: layout tests green; no LYFE rules left in the old stylesheets; tab bar Today · Map · Capture · Shop · Me; offline tick replayed after airplane mode.
- [ ] P2: Today matches the 545 structure; rings animate (DrawSVG) and react in <100ms; reduced motion respected.
- [ ] P3: the evening plan takes ≤3 screens and <60 s; no daily "why"; the morning is ticking only.
- [ ] P4: a live strength session with previous values, rest timer, PR and the required satisfaction 1-10; a quick log in <10 s; pull-up counter; weigh-in; `/body` charts.
- [ ] P5: the meal plan is editable; meals are ticked from Today; Diet 100% is computed; the cheat meal needs its token; water widget.
- [ ] P6: the wallet ledger is backfilled and equal to the old totals; every catalog rule is enforced; hold-to-buy; inventory timers with an end push; History with earned vs spent.
- [ ] P7: History Day/Month/Character/Photos; every capture is linked; done items show the real photo.
- [ ] P8: a test push reaches the iPhone; the Bible schedule reminders fire; ticking cancels the reminder.
- [ ] P9: `validate:mission-art` green; no "The Next Move"; renames doc written.
- [ ] P10: English / Content / Network quick logs; people met → Business OS prospect; business tasks sync both ways; Assets screen.
- [ ] P12: Heat live; at least one drop and one loot roll observed in production logs; the chest celebration works.
- [ ] P13: the Story menu (mobile cards + desktop pause-menu layout with keyboard); the 5 campaign screens with the 5 tabs; operations with pace and projection (Ten Thousand Doors, The Fifty, Eighty-Two); Omni Presence +1 per video checked; Pool Master and AURA (private streak) in Side Jobs; a DM log moves Ten Thousand Doors and a weigh-in moves Eighty-Two automatically; the Tracked HUD on Today; Mission Complete / Boss Down / Failed overlays; art prompts doc written.
- [ ] Every phase: `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run predeploy` green; new tables in `db/factory-tables.json`.

## Ask Gabriel (never invent these)
1. His training program/templates (or just let him save them from real sessions).
2. His meal plan (slots, times, contents). The app ships with an empty plan + editor.
3. Confirm or adjust the NEW shop items and prices (2h gaming 400, half day off 1,000, dessert 150, skip one 250, streak shield 800, loot key 250).
4. Asset tiers for vehicle and gear, plus the art.
5. Review `docs/lyfe-mission-renames.md` (story + campaign missions) and `docs/lyfe-missing-art.md`.
6. The VAPID setup in Render (P8).
7. The campaign key art (from `docs/lyfe-campaign-art-prompts.md`), plus deadlines for Ten Thousand Doors and The Fifty if he wants them (otherwise projection only), confirmation of the MERCENARY deadline (2027-01-15), and any other operations or masteries (through the editor). AURA: the tiers (7/30/90 days) and whether a reset adds Heat.
