# FACTORY PROMPT — LOT32 · MOBILE FOUNDATION (senior review, 19/11/2026)

Reviewed at commit `4f34dc3` (LOT31 phase 1 nav). This lot adds **no features**. It fixes why every UI change breaks something else on the phone.

**Order:**
1. LOT31 §7c capture hotfix (wrong points awarded);
2. **this lot**;
3. the rest of LOT31.

LOT31's screens (Today reset, pause menu, ＋ capture, shop) get built on top of this foundation, not on the current one.

Repo rules unchanged:
- idempotent Node migrations, no `prisma db push/migrate`;
- `npm run db:check-boundary`, no `nerve_*`;
- English UI;
- `npm run predeploy` before push.
- Skills: mobile-developer (PWA, offline, iOS), senior-frontend (structure, perf budget), GSAP plugins (motion only).

---

## 0. Findings (measured, not guessed)

| # | Finding | Evidence | Mobile impact |
|---|---|---|---|
| F1 | **LYFE is a skin on top of the Factory desktop app.** The root layout mounts `FactoryShell` + `AppChrome` on every route: 30-link sidebar, cmdk command palette, chat, framer-motion, GtaHud, WeatherWidget, NotificationStack, OverlayStage, CaptureSheet. Then CSS hides parts of it with `.is-lyfe-screen … !important`. | `app/layout.tsx`, `components/factory-shell.tsx`, `lyfe.css:64-66` | Every fix breaks a neighbour (vanished sidebar, double logo, chat bubble overlap). This is the root cause of the "chaos". |
| F2 | **Too heavy for a phone.** Today ships **≈990 KB of JS** (framework/main 301 KB + 689 KB app chunks, uncompressed) and **448 KB of CSS in 4 files**, including the 236 KB Factory `globals.css` and the MapLibre CSS on a screen with no map. | `.next` build of 19/11 17:15 | 2–4 s to interactive on 4G. The app feels slow to open and the first tap lags. |
| F3 | **4 font families**: Geist Sans, Geist Mono, Anton, and Inter via `@fontsource-variable/inter` (not subset, not preloaded). | `app/layout.tsx`, `app/(game)/layout.tsx` | Font swap flash, extra ~200 KB. |
| F4 | **Two libraries for each job**: framer-motion + GSAP, SWR + react-query, recharts + tremor, sonner + custom toasts. | `package.json` | Double bundle weight and two behaviours for the same thing. |
| F5 | **Client-only rendering.** Today and Character render an empty shell, then fetch, then show the data ("Loading character…" in `review/lot31/phase1-nav-character-390.png`). | `components/lifesium-day.tsx` fetches `/api/lifesium/today` in `useEffect` | Every open of the app = a spinner. A daily app must open instantly. |
| F6 | **The service worker caches nothing useful.** Navigations are network-only, with `/offline.html` as the fallback. | `public/sw.js` | Opening the app with a weak signal shows the offline page. No instant reopen. |
| F7 | **Mega-line code.** `lifesium-day.tsx` = 25 KB in 79 lines (one line is 4,173 chars). `lyfe.css` has a single 63,744-char line. `globals.css` = 234 KB. | `awk` line lengths | Unreviewable, huge diffs, Codex edits collide, bugs hide (the haptic-after-await bug lives in one of these lines). |
| F8 | **CSS has no system**: 7 global stylesheets, 91 `!important`, 37 `position:fixed`, an ad-hoc z-index ladder (1/2/10/20/40/70/100), 133 `:hover` rules and **0** `@media (hover:hover)`, 17× `100vh`. | `app/*.css` | Hover states stick after a tap on iPhone, layouts jump when the Safari toolbar moves, and sheets end up under the tab bar. |
| F9 | **Wrong scroll model.** Content scrolls inside a nested `overflow:auto` div in a `100dvh` box. | `lyfe.css` `.lyfe-scroll-content` | On iOS: tapping the status bar doesn't scroll to top, the Safari toolbar doesn't collapse, scroll momentum/rubber-band feels off, and the keyboard covers inputs in sheets. |
| F10 | **Inputs under 16px** (11/12/13/14px). | `lyfe.css`, `globals.css` | iOS zooms the whole page when you tap a field (plan, note, capture) and stays zoomed. |
| F11 | **4 navigation systems on one phone screen**: hamburger + bottom tabs + "WORK ↗" + the Me list. On Character, the menu list renders above the page title. | `phase1-nav-*-390.png` | Nobody knows where to tap. LOT31 §7 (Today · ＋ · Menu) replaces all four. |
| F12 | **Route sprawl**: 104 pages and 227 API routes, with FR/EN duplicates (`calendar`/`calendrier`, `gallery`/`galerie`, `ideas`/`idees`, `pillars`/`piliers`, `goals`/`objectifs`, `content`/`contenu`). Manifest shortcuts point to old pages (`/missions`, `/captures`). | `find app -name page.tsx` | Dead ends, 2 versions of the same screen. |
| F13 | **Haptics fire after `await`** (already in LOT31 §8). | `lifesium-day.tsx markGoals` | No haptic on iPhone. |
| F14 | **No mobile interaction tests.** There is only a screenshot/layout spec; nothing tests tap → ring update, sheet + keyboard, offline queue replay, or install. | `tests/` | Regressions ship unnoticed. |

---

## 1. Split the app: LYFE gets its own root layout (fixes F1, F2, F3, F11)

Use Next's **multiple root layouts**:

```
app/
  (lyfe)/layout.tsx       ← its own <html><body>: Inter (next/font, latin subset) + Anton (titles only), lyfe tokens,
                             LyfeShell (top bar + tab bar/rail), PwaRegister, Toaster. NOTHING from the Factory.
  (lyfe)/today, plan, map, shop, character/…, story/…, calendar, business/…, settings/…
  (factory)/layout.tsx    ← today's root layout moved here unchanged: FactoryShell, AppChrome, globals.css, black-theme…
  (factory)/…all legacy Factory pages
```

- Move `app/layout.tsx` → `app/(factory)/layout.tsx`, and every non-LYFE page into `(factory)`. URLs don't change (route groups don't affect URLs).
- **Delete** `.is-lyfe-screen`, `isLyfeScreen` and every LYFE override in the Factory CSS. LYFE never imports `globals.css`, `black-theme.css`, `gta-layer.css`, `work.css` or the MapLibre CSS (MapLibre CSS is imported only inside the map component).
- Navigation between the two layouts is a full page load. That's fine: the Factory content pages are desktop tools reached from Menu › Business › Studio.
- LYFE's desktop rail (LOT31 §7) lives in `LyfeShell`, not in the Factory sidebar.
- Fonts: Inter + Anton through `next/font` only. Remove `@fontsource-variable/inter`, and Geist from LYFE.

**Budget (enforced in CI, `scripts/check-bundle.js` reading `.next/app-build-manifest.json`, part of `predeploy`):**

| Route | JS (gzip) | CSS (gzip) |
|---|---|---|
| `/today` | ≤ 180 KB | ≤ 25 KB |
| `/shop`, `/character/*`, `/calendar` | ≤ 220 KB | ≤ 30 KB |
| `/map` | ≤ 450 KB (MapLibre is lazy-loaded, `next/dynamic`, `ssr:false`) | ≤ 40 KB |

The build fails if a budget is exceeded.

## 2. One library per job (F4)

Inside `(lyfe)`:

| Job | Use | Don't use |
|---|---|---|
| Animation | GSAP | framer-motion |
| Data | SWR | react-query |
| Charts | small hand-written SVG components (`components/lyfe/charts/`) | recharts / tremor |
| Toasts | sonner | custom toasts |
| Icons | `lucide-react` with per-icon imports | — |

The Factory side keeps what it has (don't refactor it).

## 3. Instant open: server data + cached shell (F5, F6)

- **Server-first:** each LYFE page is a server component that loads its data (shared `lib/lifesium/*-service.ts`, the same functions the API uses) and passes it to the client as SWR `fallbackData`. No "Loading…" on first paint.
- Use `loading.tsx` skeletons only for sub-tabs that are genuinely slow (map, history photos).
- **Offline/instant reopen:**
  - the SW precaches the LYFE app shell (the built `/_next/static` assets of the `(lyfe)` routes, versioned by `BUILD_ID`);
  - navigations use stale-while-revalidate for `/today`, `/shop` and `/character`;
  - `/api/lifesium/today` is stale-while-revalidate with a 24h max-age in IndexedDB.
  - Opening the app with no signal shows yesterday's/last data plus a small "Offline · N pending" pill, never `offline.html`.
  - Mutations keep using the existing IndexedDB offline queue (`lib/client/offline-mutations.ts`).
- SW update flow: new version → "Update ready · Reload" toast. Never auto-reload while a sheet is open.
- Targets on a mid iPhone, throttled "Fast 4G" in Playwright: **LCP < 1.5 s, INP < 100 ms on a check tap**, warm reopen < 500 ms.

## 4. Scroll, viewport, keyboard (F8 partly, F9, F10)

- **Document scroll.** The body scrolls. The top bar is `position: sticky; top: 0` with `padding-top: env(safe-area-inset-top)`. The tab bar is `position: fixed; bottom: 0` with `padding-bottom: env(safe-area-inset-bottom)`, and the page has matching bottom padding. Delete the nested `overflow:auto` container.
  - The map is the only exception (full-screen fixed canvas).
- Replace every `100vh` with `100dvh` (layout) or `100svh` (hero minimum).
- **Sheets:** one `Sheet` component (`components/lyfe/ui/sheet.tsx`):
  - `position: fixed`, `max-height: 92dvh`, its own scroll, and `overscroll-behavior: contain`;
  - body scroll locked while it's open;
  - drag-to-dismiss (GSAP Draggable);
  - focus trap;
  - it lifts above the keyboard using `visualViewport` (resize/scroll listeners set `--kb` height).
  - Every bottom sheet (Today's 5, morning, capture, shop item, plan) uses it.
- **Inputs ≥ 16px**, always. Add `inputmode`/`enterkeyhint`/`autocomplete` on every field (numbers → `inputmode="decimal"`).
- `:hover` styles only inside `@media (hover: hover) and (pointer: fine)`. Touch feedback = `:active` scale .97 + haptic.
- `touch-action: manipulation` on interactive elements (no double-tap zoom delay). Remove the global `a { min-height:44px }`.
- z-index scale as tokens in `lyfe.css`: `--z-base 0, --z-sticky 10, --z-tabbar 20, --z-sheet 30, --z-toast 40, --z-overlay 50`. No other values allowed in LYFE CSS.
- Pull-to-refresh on Today (custom, GSAP; it revalidates SWR) since the native one is lost in standalone mode.

## 5. Code structure (F7)

- Add **Prettier** (`printWidth: 110`) + `npm run format:check` in `predeploy`. Run it once on all LYFE files in a separate formatting-only commit (no logic changes in that commit).
- Split `components/lifesium-day.tsx` into `components/lyfe/today/`:
  - `TodayScreen`;
  - `ExecutionBlock`;
  - `UpNext`;
  - `TodayList`;
  - `TrackedStrip`;
  - `sheets/FiveSheet`;
  - `sheets/MorningSheet`;
  - `useToday` (SWR + optimistic mutations + haptics).
  - Max ~200 lines per file.
- **CSS:**
  - LYFE uses `app/(lyfe)/lyfe.css` for tokens/reset + **CSS Modules** per component (`*.module.css`);
  - no global class soup, no `!important` (lint: `stylelint` rule `declaration-no-important` on `(lyfe)`).
- One shared UI kit in `components/lyfe/ui/`: Button, CheckRow, Sheet, Tabs (swipeable), Chip, Ring, Counter, Stepper, Scale10, HoldButton, Toast helpers. Screens may not hand-roll these.
- Mutations go through one hook, `useLyfeMutation(endpoint, optimisticFn)`, which:
  - fires haptic + sound synchronously;
  - applies the optimistic update;
  - queues offline;
  - attaches an Idempotency-Key;
  - rolls back on error.
  - Fixes F13 everywhere at once.

## 6. Routes clean-up (F12)

- Every LYFE screen lives under the LOT31 §7 sections: `/today`, `/map`, `/story/*`, `/calendar`, `/character/{stats,body,history,properties,money,inventory}`, `/shop/*`, `/business/*`, `/settings/*`.
- FR duplicates and legacy LYFE routes → permanent redirects in `next.config` (`calendrier→calendar`, `galerie→gallery`, `idees→ideas`, `piliers→pillars`, `objectifs→goals`, `contenu→content`, `/missions→/story`, `/captures→/character/history?tab=photos`, `/body→/character/body`, `/history→/character/history`, `/agenda→/calendar`, `/habits→/character/stats`, …). Then delete the duplicate page files.
- Manifest:
  - `id: "/"`, `start_url: "/today"`;
  - shortcuts = Today, ＋ New action (`/today?capture=1`), Map, Shop;
  - add `"display_override": ["standalone"]`.
- `scripts/check-routes.js` (in predeploy): every `<Link href>` in `(lyfe)` points to an existing route or redirect.

## 7. Mobile test suite (F14)

Playwright projects for **iPhone 14 (WebKit)** and **Pixel 7 (Chromium)**, plus a "Fast 4G" throttled run:
1. Open `/today` → the data is visible without a spinner (server-rendered content in the first HTML).
2. Tap a check → the ring updates within 100 ms (optimistic), the balance chip increments, and the request has an Idempotency-Key.
3. Offline: check 2 items → the "2 pending" pill shows → go online → replay → the server has both, no duplicates.
4. Open the capture sheet, focus the note → the page isn't zoomed (`visualViewport.scale === 1`) and the input is visible above the keyboard (emulated).
5. Sheet drag-down closes it, and body scroll is restored.
6. No horizontal overflow at 360 px on every `(lyfe)` route (`scrollWidth <= clientWidth`).
7. Tap targets: every button/row ≥ 44×44 (automated scan).
8. Bundle budget script passes.
9. Lighthouse mobile (CI, `/today`): Performance ≥ 90, Accessibility ≥ 95, PWA installable.

Screenshots for every route at 390 and 1440 go to `review/lot32/`.

## 8. Commits (in this order, each one green)

1. `chore(lyfe): prettier + format check` (formatting only).
2. `refactor(lyfe): split root layouts (lyfe)/(factory)`, removing the `is-lyfe-screen` hacks.
3. `refactor(lyfe): document scroll, Sheet, z-index tokens, 16px inputs, hover media`.
4. `refactor(lyfe): split Today into components + useLyfeMutation`.
5. `perf(lyfe): server-first data, fonts, one lib per job, lazy map, bundle budget`.
6. `feat(lyfe): service worker app shell + offline reopen`.
7. `chore(lyfe): route redirects + manifest`.
8. `test(lyfe): mobile Playwright suite (WebKit + Chromium)`.

## Definition of done

- [ ] No `is-lyfe-screen`, no `.is-lyfe` overrides; LYFE pages render no Factory component.
- [ ] `/today` ≤ 180 KB JS gz, ≤ 25 KB CSS gz (the budget script is in predeploy).
- [ ] First HTML of `/today` contains the day's data; no "Loading…" on open.
- [ ] Reopen with no signal shows the last data + the pending pill.
- [ ] No nested scroll container; status-bar tap scrolls to top on iOS.
- [ ] All inputs ≥ 16px; no iOS zoom on focus.
- [ ] 0 `!important` and 0 bare `:hover` in `(lyfe)` CSS.
- [ ] No LYFE file over 300 lines; Prettier check passes.
- [ ] One library per job in `(lyfe)` (grep: no `framer-motion`, `@tanstack/react-query`, `recharts`, `@tremor` imports).
- [ ] Mobile Playwright suite green on WebKit + Chromium; Lighthouse mobile ≥ 90 perf.
- [ ] `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run predeploy` pass.
