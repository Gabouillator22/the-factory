# FACTORY PROMPT — LOT34 · LYFE COMMAND WALL (`/tv`)

> Single self-contained prompt for Codex. Read it fully before touching code.
> Scope: rebuild the existing `/tv` page of L.Y.F.E into a live, always-on "command wall" for Gabriel's life, shown 24/7 on a TV.
> Same repo (`the-factory`), same project, same data. One page, one API. No new product surface elsewhere.

---

## 0. Ground rules (non-negotiable)

1. Follow `the-factory/CLAUDE.md`: no `prisma db push` / `migrate`; no new tables are needed for this lot (if you think one is, stop and write why in `DECISIONS.md` instead of creating it). Never read or touch `nerve_*`. Run `npm run db:check-boundary` before and after. All user-facing text in **English**.
2. **Never draw an empty widget.** A widget with no real data does not render; the layout reflows (rules in §5). No placeholder numbers, no fake series, no "Lorem", no demo data. If a value is unknown it is absent, not `0` and not `—`.
3. **Original art only.** "Iron Man / Jarvis / Palantir" is a *mood*, not a source. No Marvel suit, no arc reactor replica, no Stark/Palantir logos, names, fonts or screenshots. The 3D unit (§6) is an original design built from primitives in code. No downloaded 3D models.
4. Reuse LYFE engines: `dailyBundle()` (`lib/lifesium/day-service.ts`), the conditions route, campaigns, places. The numbers on the wall must equal the numbers in the app.
5. Performance budget for `/tv`: route JS ≤ 250 kB gzipped excluding the lazily loaded 3D chunk; 3D chunk ≤ 180 kB gzipped; steady state ≤ 25% of one CPU core on a 2020 MacBook Air; no memory growth over 6 h (Playwright long-run check, §9).
6. Keep the work in `app/(game)/tv/`, `app/api/tv/`, `components/lyfe/tv/` (new folder). Touch nothing else except the fixes listed in §8.

---

## 1. Review of the current `/tv` (what is wrong)

Current state: `app/(game)/tv/page.tsx` + `tv.css`, API `app/api/tv/route.ts`. It works and the data is real, but:

| # | Problem | Consequence |
|---|---|---|
| R1 | It is the mobile LYFE app's cards (`lyfe-panel`, 20 px radius, gradient fill) blown up to TV size. | Looks like a phone screenshot on a TV. No hierarchy, nothing "command". |
| R2 | 3 equal columns of stacked cards; hidden panels leave large black holes (center column under the rings). | Unbalanced, feels unfinished. |
| R3 | Nothing moves except the clock. Data refreshes silently. | It is a static page, not a *live* wall. |
| R4 | No time dimension: no 24 h view, no "what's next", no event log. | You can't read your day at a glance from the couch. |
| R5 | Weather is a text line. LYFE already has hourly rain, UV, waves, PM2.5, sunrise/sunset. | Best live data on the screen is the least visible. |
| R6 | Dark only. Black + grey cards = low contrast in a bright room. | Unreadable at daytime in Phuket. |
| R7 | Typography: mixed sizes, ellipsized campaign goals, small mono labels at 11 px. | Not legible from 3–4 m. Min body text on the wall = 22 px at 1080p. |
| R8 | `conditions` route returns sunrise/sunset dated 2026-11-17 (Next data cache stuck: `fetch(..., { next: { revalidate: 900 } })`). | Wrong sun times; would break the auto theme. Fix in §8. |
| R9 | Work numbers (0 clients, 17 late tasks) sit in a small corner card. | The one metric that must hurt is buried. |

---

## 2. Design direction — "LYFE // COMMAND"

Mood: a tactical operations wall for one person. Think situation room, flight HUD, survey charts: hairlines, brackets, coordinates, mono numerals, slow sweeps. Calm, precise, readable from the couch. Inspired by Skynet's tokens (ice accent `#cfe6ff`, Geist, glass hairlines) and LYFE's language (ring colors, campaigns, missions, 545 black & white discipline).

### 2.1 Themes (light default by day, dark by night)

Tokens are CSS variables scoped on `.cw` (command wall root) with `data-theme="light|dark"`. Never hardcode a color in components.

| Token | Light ("chart paper") | Dark ("night ops") | Use |
|---|---|---|---|
| `--cw-bg` | `#EEF0EC` | `#000000` | page |
| `--cw-surface` | `#F7F8F5` | `#07090B` | widget fill |
| `--cw-line` | `rgba(16,24,32,.14)` | `rgba(207,230,255,.14)` | hairlines, grid |
| `--cw-line-strong` | `rgba(16,24,32,.42)` | `rgba(207,230,255,.42)` | brackets, axes |
| `--cw-text` | `#0E1418` | `#F5F7F7` | primary |
| `--cw-text-2` | `#4A5560` | `#A1A9B2` | secondary |
| `--cw-text-3` | `#7D8791` | `#5F6872` | labels |
| `--cw-accent` | `#0F5B8C` | `#CFE6FF` | live, primary series (Skynet ice in dark) |
| `--cw-ok` | `#127A5A` | `#62E3CF` | done / go |
| `--cw-warn` | `#B26A00` | `#FFC24A` | soon / watch |
| `--cw-bad` | `#C62B35` | `#FF5E57` | late / no-go / 0 clients |
| `--cw-five` | `#E0313F` | `#FF3B4E` | LYFE ring: Today's 5 |
| `--cw-morning` | `#7A45D6` | `#A66BFF` | LYFE ring: Morning |
| `--cw-body` | `#1F9D5B` | `#3DDC84` | LYFE ring: Body |

Light mode is not "inverted dark": no glow, no shadows; hairlines and fills only. Dark mode may use a 0–8 px glow on live elements only (`--cw-glow`).

**Switching**
- `auto` (default): light between today's sunrise and sunset from the conditions route, dark otherwise. 2-second cross-fade on `background-color, color, border-color, fill, stroke` only.
- URL `?theme=light|dark|auto` (TV browsers have no easy UI) and key `T` cycles. Persist the choice in `localStorage` wrapped in try/catch; URL wins over storage.
- Small theme indicator in the header (`AUTO · DAY`, `DARK`, `LIGHT`).

### 2.2 Type
- Geist Sans (labels, titles), Geist Mono (all numbers, codes, timestamps). Already loaded in the root layout.
- Labels: Mono, uppercase, `letter-spacing: .18em`, 13 px @1080p.
- Body: 22 px min. KPI numerals: 56–96 px, weight 300, tabular.
- Never ellipsize a campaign goal or event title; wrap to 2 lines max, then shrink one step.

### 2.3 Visual grammar
- Widgets are **frames, not cards**: 1 px `--cw-line` border, 0–2 px radius, corner brackets (12 px L-shapes in `--cw-line-strong`), a header strip `CODE · TITLE ............ STATUS`. Each widget has a code: `W-01 OPS CLOCK`, `W-02 EXECUTION`, etc.
- Background: faint 48 px grid in `--cw-line` at 35% + a coordinate tick ruler along the left and bottom edges (`07°53'N 98°23'E` = Phuket home from settings `home_location`).
- Top band: `LYFE // COMMAND · GAME DAY 009/090 · BANGKOK UTC+7 · LINK ● LIVE · THEME AUTO·DAY`. Generic wording only: no real-world classification markings.
- Motion: slow and purposeful. Sweep lines (8–12 s), number tick-ups on change (GSAP, already in repo: `lib/client/gsap.ts`), blinking cursor on the event log, pulse on the live dot. Nothing flashes faster than 1 Hz. `prefers-reduced-motion` → no sweeps, no rotation of the 3D unit.

---

## 3. Layout (16:9, designed at 1920×1080, scaled with the existing zoom-fit approach)

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ TOP BAND  LYFE // COMMAND · GAME DAY 009/090 · BKK UTC+7 · ● LIVE · THEME AUTO·DAY   │
├───────────────┬───────────────────────────────────────────┬──────────────────────────┤
│ W-00 CLOCK    │ W-01 OPS CLOCK (24h ring)                  │ W-05 ENVIRONMENT         │
│  17:42:08     │  calendar + plan + now hand + sun arc      │  temp · rain strip 24h   │
│  SAT 28 NOV   │                                            │  UV · waves · PM2.5      │
├───────────────┤  W-02 EXECUTION (LYFE rings, center)       │  SEA ● RIDE ● SUN ●      │
│ W-03 TODAY    │                                            ├──────────────────────────┤
│  The 5        │                                            │ W-06 CAMPAIGN RADAR      │
│  Morning      ├───────────────────────────────────────────┤  5-axis polar + list      │
│  Next event   │ W-04 TACTICAL MAP · PHUKET                 │                          │
│               │  places + active missions + home           ├──────────────────────────┤
├───────────────┤                                            │ W-08 3D UNIT (rotating)  │
│ W-07 BUSINESS │                                            │  jet / exosuit / core    │
│  CLIENTS 0    ├───────────────────────────────────────────┤                          │
│  DMs · LATE   │ W-09 TELEMETRY (30d execution + XP)        │                          │
├───────────────┴───────────────────────────────────────────┴──────────────────────────┤
│ W-10 EVENT LOG  ▸ 17:31 +25 XP Morning: Weigh in  ▸ 16:02 Mission accepted ...  ▮     │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

CSS grid: `grid-template-columns: 360px 1fr 520px; grid-template-rows: 64px 1fr 1fr 220px 72px` (at 1920×1080 design size). Use named areas so reflow (§5) is just area reassignment.

---

## 4. Widgets — data, visual, behavior

Each widget = one component in `components/lyfe/tv/`, receives a typed slice of `/api/tv`, returns `null` when its render condition is false.

| Code | Name | Data source | Visual | Renders when |
|---|---|---|---|---|
| W-00 | Clock | client clock, tz from API | `HH:MM` 120 px mono + `:SS` small, date, greeting | always |
| W-01 | Ops clock | `bundle.calendar` (today), today's plan (`life_day_plans`: wake, workout time), `five` items with `plannedTime`, sunrise/sunset | 24 h polar ring: hours ticks, sun arc (day segment shaded), event arcs (accent), planned workout (body color), **now hand** sweeping in real time, next event label at the hand: `NEXT 18:30 · Call Steve · in 48 min` | ≥1 timed item today **or** sun data present (sun arc alone is real data) |
| W-02 | Execution | `dailyBundle`: pct, countsDetail, streak, program, rank, level, points | LYFE three rings (reuse `ExecutionRings` geometry, recolored with `--cw-five/morning/body`), big pct, `RANK · LVL · PTS · STREAK`, program bar `DAY 9/90` with tier | bundle present |
| W-03 | Today | `five`, `morning`, next calendar event | Two lists, LYFE check grammar (circle/filled), done rows struck in `--cw-text-3`. Section header counts `3/5` | five non-empty **or** morning non-empty |
| W-04 | Tactical map | `life_places` (lat/lng, pinType, favorite), active `life_missions`/`life_story_missions` with place, `home_location` setting | MapLibre (already a dependency) with a **custom minimal style** (no basemap tiles needed: draw coastline from the existing map source if available, else a plain grid + places). Pins = small glyphs by category (reuse LYFE pin categories), home = crosshair, active missions = pulsing diamond. Slow auto-pan between active missions every 20 s. Theme-aware style. | ≥1 place with coords |
| W-05 | Environment | conditions route (extend with **hourly** temp/rain/UV for next 24 h, §7) | Big temp, condition word, 24 h strip chart (rain probability bars + temp line), UV/waves/PM2.5 as mini gauges, SEA/RIDE/SUN go/no-go lamps, sunset countdown | conditions present |
| W-06 | Campaign radar | `life_campaigns` (5) + real measurements only | Polar 5-axis radar. Axis value = **time burned** = elapsed / (deadline − start) per campaign (real: dates exist). Second series = **progress** only where a real measurement exists (Iron Discipline today: habits logged / active habits). List under the radar: `CODE NAME · goal (2 lines) · T-48D`. T-<60d in warn, T-<14d in bad | ≥1 campaign |
| W-07 | Business | `biz_clients`, `dm_messages` (outbound/outgoing), `biz_tasks` | `CLIENTS CLOSED` huge numeral in `--cw-bad` while 0, DMs today / 7 d with 14-day micro bars, late tasks count. Subtitle: `ACQUISITION FIRST` | always when any of the 3 tables answers |
| W-08 | 3D unit | — (decor + status text from API) | See §6 | WebGL available, else SVG fallback (§6.4) |
| W-09 | Telemetry | `dailyHistory` (30 d pct + 7 d avg), `xp30` | "Military" bar code chart: 30 thin vertical bars, 7 d avg as stepped line, threshold line at 100 %, x ticks every 7 days. XP as a second lane underneath (same x axis). | ≥3 days with pct > 0 **or** ≥3 days with XP > 0 (render only the lane(s) that qualify) |
| W-10 | Event log | `life_xp_events` (last 24 h: reason, delta, time), `life_day_actions.doneAt`, `life_morning_logs.doneAt`, mission status changes, calendar starts, `life_news_items` headlines | Single-line terminal feed, newest left, auto-scroll every 6 s, blinking block cursor, each item `HH:MM · TYPE · text · +XP`. New items arriving on poll slide in and flash accent once. | ≥1 item in last 24 h, else the band shows the static top band status line instead (still real data: pct, left, next event) |

### 4.1 Live behavior (whole wall)
- SWR poll `/api/tv` every 30 s (`refreshInterval`, `revalidateOnFocus: false`), keep previous data on error.
- Diff on poll: any changed KPI ticks up with GSAP (0.8 s), and pushes a synthetic log line (`17:42 · LIVE · Day executed 40% → 60%`).
- Status: `● LIVE` (ok), `● STALE 3 MIN` (warn after 2 min without success), `● LINK DOWN` (bad after 10 min).
- Burn-in: whole wall drifts ±3 px every 60 s; the top band's text alternates position every 10 min; dark theme never shows a static pure white area > 2% of the screen.
- Screen wake lock (already done), hidden cursor, full reload every 6 h, `F` key = fullscreen.

---

## 5. Empty-data and reflow rules

1. A widget with no data returns `null`. Do not render its frame.
2. Grid reflow by named areas:
   - W-04 missing → W-01/W-02 take its rows (center column = ops clock + execution, bigger).
   - W-09 missing → W-04 grows down.
   - W-03 missing → W-07 grows up to fill the left column.
   - W-06 missing → W-05 grows down.
   - W-10 missing → band shows the status line (pct, left, next event).
3. Partial series: a chart only draws lanes that qualify (W-09 rule). A gauge only appears if its value is non-null.
4. Write one unit test per widget render condition (pure functions in `components/lyfe/tv/rules.ts`).

---

## 6. W-08 — the 3D unit (bottom right)

### 6.1 Concept
A slowly rotating, **original** wireframe "unit" in a holographic/survey style, cycling between three models every 90 s with a 1.2 s dissolve:
1. **AIRFRAME** — an original delta-wing jet: fuselage (lathe), delta wing, canards, twin tails, built from `BufferGeometry`.
2. **EXOFRAME** — an original armored exosuit silhouette: segmented capsules and boxes (head visor, torso plates, shoulder pods, limbs). Angular, military, deliberately not resembling any existing character.
3. **CORE** — a geodesic icosphere with orbiting rings: the "operator" presence.

### 6.2 Rendering
- `three` as a new dependency (exact version pinned), loaded with `next/dynamic` + `ssr: false` only on `/tv`.
- Material: `EdgesGeometry` + `LineSegments` in `--cw-accent` (read the CSS var at runtime, update on theme change); faint `MeshBasicMaterial` fill at 6% opacity; a horizontal scan plane moving up and down; a ground ring with degree ticks under the model.
- Camera fixed, model rotates on Y (0.12 rad/s) with ±4° pitch bob.
- Cap at 30 fps, `devicePixelRatio ≤ 1.5`, pause when `document.hidden`, dispose geometries on model swap.

### 6.3 Overlay (real data only)
Text around the model in mono, like a spec sheet:
`UNIT · OPERATOR GABRIEL · LVL 1 ROOKIE`
`READINESS 60%` (= day pct) · `STREAK 0D` · `XP 50/100`
`MISSION · Ten Thousand Doors · T-398D` (nearest active mission/campaign).

### 6.4 Fallback
No WebGL or reduced motion → static SVG line drawing of the AIRFRAME (same original design, 3/4 view) with the same overlay.

---

## 7. API — `/api/tv` changes

Keep one endpoint. Extend the response (typed in `components/lyfe/tv/types.ts`, shared by route and page):

```ts
type TvPayload = {
  at: string; tz: string; today: string;
  home: { lat: number; lng: number; label: string } | null;
  character: {...} | null;
  day: {... existing ..., plan: { wake: string|null; workoutType: string|null; workoutTime: string|null } | null } | null;
  events: { id; title; start; end: string|null; source; allDay; date }[] | null;       // add `end`
  conditions: {... existing ..., hourly: { time: string; temp: number|null; rain: number|null; uv: number|null }[] } | null;
  campaigns: { key; name; goal; start: string|null; deadline: string|null; daysLeft: number|null; timeBurned: number|null; progress: number|null }[] | null;
  places: { id; name; lat; lng; type: string|null; favorite: boolean }[] | null;      // cap 200
  missions: { id; title; status; points; lat: number|null; lng: number|null }[] | null;
  work: {... existing ..., dmSpark: { day: string; sent: number }[] } | null;
  log: { at: string; type: "xp"|"five"|"morning"|"mission"|"calendar"|"news"; text: string; xp: number|null }[] | null; // last 24 h, newest first, cap 30
};
```

- Each block stays wrapped in `safe()`; a failing block = `null`.
- `campaigns.start`: use `created_at` of the campaign row if no explicit start exists; if neither, `timeBurned = null`.
- Cache: in-memory 10 s for the whole payload; conditions in-memory 10 min (see §8).
- Auth: the route stays behind the existing middleware. Add an optional `TV_TOKEN` env: `GET /tv?token=…` sets the normal session cookie once (same signer as login), so the TV only needs the link. If `TV_TOKEN` is unset, nothing changes.

---

## 8. Fixes outside `/tv` (allowed)

1. `app/api/lifesium/conditions/route.ts`: the Next data cache serves stale forecasts (sunrise dated 2026-11-17 on 2026-11-28). Replace `next: { revalidate: 900 }` with `cache: "no-store"` + a module-level in-memory cache (10 min). Add `temperature_2m` to `hourly` and expose `hourly` (next 24 h). Today's LYFE screen must keep working unchanged.
2. `components/lifesium-day.tsx`: keep `ExecutionRings` exported (already done) — or extract its geometry to `components/lyfe/tv/rings.tsx` and import it in both places. No visual change on Today.

---

## 9. Phases & acceptance

| Phase | Deliverable | Done when |
|---|---|---|
| P1 | Tokens + themes + grid shell + top band + W-00, theme auto/URL/key, §8 fixes | Playwright screenshots light & dark at 1920×1080 and 3840×2160; auto theme picks correct mode from real sunrise/sunset; Today page unchanged (screenshot diff) |
| P2 | API extension (§7) + `types.ts` + `rules.ts` + unit tests | `npx tsx tests/tv-rules.test.ts` green; `/api/tv` returns every block or `null`, never throws |
| P3 | W-02, W-03, W-07, W-05, W-06 | Values equal `/api/lifesium/day` for the same day (test compares) |
| P4 | W-01 ops clock, W-09 telemetry, W-10 event log, live diff + tick-ups | Completing a morning step in the app shows on the wall within 30 s with a log line |
| P5 | W-04 tactical map | Renders places from DB, auto-pans; theme-aware; ≤ 1 MapLibre instance |
| P6 | W-08 3D unit + SVG fallback | 3 models cycle; 30 fps cap verified; chunk size within budget; reduced-motion = static |
| P7 | Hardening | 6 h Playwright soak at 1920×1080: no console errors, heap growth < 30 MB, no layout shift; empty-DB fixture run shows **zero** empty frames; `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run predeploy` all green |

Commit per phase: `feat(lyfe-tv): P<n> <summary>`.

---

## 10. Not doing (this lot)

- No new database tables, no new cron, no AI calls from the wall.
- No interaction beyond keys `T` (theme) and `F` (fullscreen). The wall is read-only.
- No sound.
- No mobile layout for `/tv` (TV and desktop only; ≥ 1280 px wide).
- No third-party 3D assets, no Marvel/Palantir branding or lookalikes.

---

## 11. Open questions for Gabriel (do not invent the answers)

1. TV hardware: which browser runs the wall (Fire TV Silk, Android TV Chrome, Mac mini Safari)? WebGL and wake-lock support depend on it.
2. Default theme if the sun data is missing: light or dark?
3. W-07: should manual outbound (DMs sent outside the Factory automation) be counted? There is no source for it today.
