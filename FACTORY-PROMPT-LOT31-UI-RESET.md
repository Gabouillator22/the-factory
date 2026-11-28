# FACTORY PROMPT — LOT31 · UI RESET (Today, wallet, shop, business, map, sidebar, haptics, push)

Gabriel tested LOT30 P1–P3 (commits c483290, b43e36c, 2690adb) on 19/11/2026. Verdict: the app still doesn't feel like an app. This lot **runs before the rest of LOT30** (P4+). It fixes what's broken and cuts what's noisy. Where it contradicts LOT30, **LOT31 wins**. Detailed data specs (shop catalog, wallet ledger, History, campaign menu) stay in `FACTORY-PROMPT-LOT30-LIFE-SCREEN.md`. This doc only says what changes and in what order.

Repo rules unchanged:
- no `prisma db push/migrate`: idempotent Node scripts in `migration/`, then edit the schema by hand and run `npx prisma generate`;
- `npm run db:check-boundary` before and after;
- no `nerve_*`;
- new tables go in `db/factory-tables.json`;
- UI text in English;
- `npm run predeploy` before push.

Skills: same 4 as LOT30 §0 (mobile-developer, senior-frontend, senior-backend, gsap-plugins). Name the skill used in each commit.

Reference: `design-reference/545/*.jpg`. **Open `home-rings.jpg`, `home-timeline.jpg`, `todays-five-sheet.jpg` and `desktop.jpg` before writing any CSS.** Compare your screenshots to them side by side at the end of each phase.

---

## V. Vision — read this first, every decision follows from it

**LYFE has two layers. They look different on purpose.**

| | DAILY layer (the 545 part) | GAME layer (the open-world part) |
|---|---|---|
| Screens | Today, Plan tomorrow, Capture, History, Work | Campaigns (Story menu), Map, Shop, Mission detail, Character, Calendar, celebrations |
| Job | Do today's actions in seconds: check, snap a photo, get reminded, keep the streak | Give the actions meaning: missions progress, points pile up, things unlock, rewards get bought |
| Feel | Calm, fast, minimal, one-handed. Opened 20×/day | Cinematic, rewarding, explorable. Opened when something happens or for fun |
| Look | Pure black & white UI, the 3 ring colours, gold for points. No images | Black & white menus **over** full-bleed, bright, sunny art (lighter, warm open-world palette). Colour lives in the pictures, not in the chrome |

**The loop that ties them:** every check in the DAILY layer instantly feeds the GAME layer:
- `+20 ⬢` lands in the wallet;
- the linked mission bar moves;
- the streak grows;
- the photo goes to History.

The GAME layer sends you back with reasons to act: a new mission, a shop item almost affordable, a timed drop, a reminder.

Rules:
- The DAILY layer never shows game clutter beyond: points chip, streak, tracked mission strip, `+N ⬢` toasts, and the full-screen celebration when something completes.
- The GAME layer never asks for daily input beyond a single "Do it now" button that jumps back to Today.
- A screen belongs to exactly one layer.

**Visual direction ("lighter open world", 100% original):**
- **Chrome:**
  - menus, tabs, lists and buttons are black (#000/#0B0B0C) and white (#FFF, greys #A1A1A6/#6E6E73);
  - thin 1px white-12% hairlines;
  - selected item = white fill + black text (pause-menu style);
  - no coloured panels, no gradients on UI.
- **Colour budget:**
  - ring colours: coral red #FF5A5F, lavender #B69CFF, mint #5EE6A8 (lighter than LOT30's);
  - gold #FFC94D for points;
  - pink #FF7AB8 for "new / unlocked" badges only;
  - nothing else is coloured.
- **Art carries the vibe:**
  - campaign cards, mission headers, shop item tiles (game layer only) use bright daylight/golden-hour photography: Phuket beaches, neon dusk, gym, pool hall, warm sun and pastel skies, with a bottom black gradient so white type stays readable;
  - Today has no art.
- **Type:** Inter for everything. One condensed display face (Anton, already loaded) **only** for campaign/mission titles and celebration overlays, uppercase.
- No GTA/Rockstar logos, fonts, names, characters or screenshots. The inspiration is the genre's mood (sunny, cinematic, black/white menus), not its assets.

---

## 0. Audit — what's wrong today (verified in code + `review/lot30/*.png`)

| # | Problem Gabriel reported | Root cause found |
|---|---|---|
| 1 | Today board too busy | `components/lifesium-day.tsx` renders **10 blocks**: header + streak + avatar, score card, week strip, timeline, Proof grid, Rivals, Execution·30d chart, XP·30d chart, Alfred, plus desktop context panel with filler text ("Keep the day moving…"). Cards inside cards, mono uppercase kickers on every block. |
| 2 | Not like 545 | Rings are thin, dark and muddy (545 = thick, saturated, glossy concentric rings). Date title is 32px and wraps on 390px ("Thursday, Nov / 19"). Each section is a bordered card (545 = one continuous black surface, sections separated by spacing only). The yellow CTA has unreadable text (grey on yellow). At 1440, score card text is clipped ("EXECUTION · DAY 3 OF", "Plan", "0" cut off). |
| 3 | Shop empty | `app/(game)/shop/page.tsx` = "Rewards arrive in Phase 6". No catalog seeded, no wallet. |
| 4 | Setup pop-up keeps appearing | `SetupSheet` (sheet `"setup"`) opens from Today. Setup belongs to the evening `/plan` flow and to Settings, never as an automatic sheet on Today. |
| 5 | Photo of the day on main page | "Proof" grid lives on Today. `/history` is a placeholder. |
| 6 | Rivals | "Rivals" section on Today (+ `components/gta/hud.tsx`). Gabriel: **no rivals, anywhere.** |
| 7 | Points budget not visible | No spendable balance exists (no wallet ledger yet), and nothing in the top bar. |
| 8 | Business part has a different UI | `/tasks` (Work) uses the old Factory glass UI, without points, rewards or the LYFE kit. |
| 9 | Map icons jump on zoom | `components/lyfe-map.tsx:104-119` clusters by **screen-pixel grid** (`Math.floor(point.x / cell)`), and rebuilds every DOM marker on each zoom tick. Grid cells move with the viewport, so groups change and cluster centroids (averaged lat/lng) shift. Labels also toggle at zoom 13.4. |
| 10 | No haptics | `haptic()` is called **after `await post(...)`** (e.g. `markGoals`). iOS only fires the switch-input haptic inside a live user gesture, and the await kills it. Haptics are also only wired in `lifesium-day.tsx`, nowhere else. |
| 11 | No notifications | `PushToggle` is only mounted in `components/settings-panel.tsx` (old Factory settings), unreachable from LYFE screens. VAPID env vars are probably not set on Render. iOS only allows push from the **installed** Home Screen app. |
| 12 | Campaign menu missing | LOT30 P13 not started. |
| 13 | Left menu disappeared | On LYFE routes `factory-shell.tsx` adds `.is-lyfe-screen`, and `lyfe.css:64` hides the shell header, **which holds the only button that opens the sidebar** under 768px. Under 768px the sidebar sits at `-translate-x-[110%]` with no way to open it. On desktop there are now two "L.Y.F.E" logos (sidebar + `lyfe-topbar`). |
| 14 | Design/size not app-like | Mixed radii, 3 font styles per card, 44px min-size forced on every `a` (including inline links), content width unbounded on desktop, floating chat bubble overlaps content. |

---

## 1. Design rules (apply to every LYFE screen, including Work)

1. **One surface.** Black background. Sections are separated by 28px of spacing and a 13px section title (`This week`, `Today`), not by bordered cards. Cards exist only for tappable objects (a task row group, a shop item, a campaign tile).
2. **Type scale (Inter):**
   - 34/700 for hero numbers only;
   - 20/650 for screen titles;
   - 15/500 for row text;
   - 13/500 for meta;
   - 11/600 tracking .08em uppercase **only** for the 1 label above the hero number.
   - Drop the mono kickers everywhere else.
3. **Colours carry meaning only (palette in §V):**
   - coral = Today's 5;
   - lavender = Morning;
   - mint = Body;
   - gold = points/wallet;
   - pink = new/unlocked;
   - white/grey for everything else.
   - No yellow CTA. The primary button is white with black text. Destructive actions are coral text.
   - All menus and lists are black & white; colour comes from art in the game layer.
4. **Radius:** 14px for rows and buttons, 22px for cards and sheets, 999px for pills. Nothing else.
5. **Mobile frame:** content max-width 480px, 16px gutters, safe-area aware, tab bar 64px + inset. No horizontal scroll at 360px.
6. **Desktop (≥1024px):**
   - the Factory sidebar is visible (see §7);
   - the main column is max 720px, left-aligned next to the sidebar;
   - right column (360px) = **Tracked mission + wallet + next reminder**, real data only. Delete the filler context panel text.
   - Never show the mobile tab bar on desktop.
7. **Touch targets:** 44px for **buttons and rows**, not for inline text links (remove the global `a { min-height:44px }` from `lyfe.css:59`).
8. **Motion:** GSAP only, 150–250ms, and respect reduced motion. The ring fill animates once on load and on each check. No stagger on every navigation (remove the shell-wide `gsap.from(node.children)` in `app-shell.tsx`; it makes every tab feel slow).
9. **Every check = haptic + sound + optimistic UI + points toast (`+20 ⬢`)**, in that order, synchronously on tap (§8).

---

## 2. Persistent top bar — points budget always visible

Replace `lyfe-topbar` (logo + "TODAY" + "WORK ↗") with:

```
[avatar/rank chip]          [⬢ 1,240]  [🔥 3]  [● Heat 1]
```

- **⬢ balance** = spendable wallet (Σ `life_wallet_ledger.delta`, LOT30 P6). Gold. Tapping it opens the Shop. When points are earned, the counter rolls up (GSAP, 400ms) and a `+N` chip floats off.
- **🔥** current streak. Tapping it opens History › Character.
- **Heat** dot appears only if Heat ≥ 1 (colour ramps up to red at 3+). Tapping it opens a sheet with the reason and how to cool it down.
- **Avatar chip** = rank initial + level ring. Tapping it opens Character.
- On desktop the same bar sits at the top of the main column. The logo stays in the sidebar only (one logo on screen).
- Data comes from `/api/lifesium/today` (add `wallet: { balance, earnedToday }`, `heat`, `streak`). One request, SWR, optimistic updates from every check.

**Wallet first:** create `life_wallet_ledger` now (LOT30 P6 spec): `id, delta int, reason, source_type, source_id, created_at, idempotency_key unique`.
- Every `awardXp` call also writes a +delta row.
- Tinkerer tax and purchases write −delta rows.
- Backfill: one row `opening_balance` = 0 (do **not** convert lifetime XP into spendable points).
- Test that the balance can't go below 0 on purchase.

---

## 3. Today — what's on it (and what leaves)

The question Gabriel asked: *"If you were using this app to centralise your life, what would you want to see?"* The answer is **three things: how am I doing, what do I do now, what's left.** Everything else moves to another tab.

### Keep (in this order, nothing else)

1. **Header row** (inside the top bar area, under it): `Thu 19 Nov · Day 3/45` in 13px grey. No big date title.
2. **Execution block (545 layout):**
   - Left: one 168px stacked ring:
     - outer red = Today's 5;
     - middle violet = Morning;
     - inner green = Body;
     - each ring 14px stroke, saturated colour, faint track of the same hue at 18%, with a subtle highlight (conic gradient + inner shadow) like `home-rings.jpg`.
   - Centre: `%` executed.
   - Right: 3 stacked stats with coloured numbers: `Today's 5 · 2/5 tasks` (red), `Morning · 3/4 habits` (violet), `Body · 1/3` (green). Each one is tappable and opens its sheet.
   - Above: `EXECUTION · DAY 3 OF 45` (the only uppercase label) and the big `67%`.
3. **Up next:** one large row, the single next action (time-based from the plan, else first unchecked in Today's 5, else a business task). It has a big check button and a "Start" button if it's a timed/workout action. This replaces the CTA button.
4. **Today list:** a single checkable list, grouped by small headers:
   - `Morning` (collapsed to one row "3/4 habits ›" once it's past noon or done);
   - `Today's 5`;
   - `Business` (max 3 tasks from Work flagged for today, with a "+N more in Work" link);
   - `Meals` (one row "Meals 2/4 ›", detail in LOT30 P5 later);
   - `Evening` (Aura check, plan tomorrow).
   - Each row has a checkbox, a title, small meta (time · campaign colour dot · `+20 ⬢`), and swipe left to skip/reassign.
5. **Tracked mission strip** (1 row): `EMPIRE · Ten Thousand Doors · 1,240/10,000 · on pace`. Tapping it opens the campaign. If nothing is tracked, hide it.

### Remove from Today

| Block | Goes to |
|---|---|
| Week strip | History › Day (date scrubber at top). Today keeps a tiny `‹ ›` day switcher in the header if needed. |
| Timeline (separate) | Merged into the Today list (times shown as meta). |
| Proof photo grid | History › Day / Photos. |
| **Rivals** | **Deleted.** Remove the component, its API fields, CSS (`.lyfe-rivals`, `.lyfe-rival*`), and the rivals HUD in `components/gta/hud.tsx`. Remove rival seeds from agent prompts. Grep `rival` → 0 UI hits. |
| Execution · 30 days chart | History › Month. |
| XP · 30 days chart | History › Character. |
| Alfred suggest box | Only inside the "Plan your five" sheet (button "Suggest with Alfred"). |
| Desktop context panel filler | Replaced by the right column (Tracked mission + wallet + next reminder). |
| Floating chat bubble | Hidden on LYFE routes (messages arrive as notifications). |

**Acceptance:** at 390×844 the whole Today (header → Today list's first 4 rows) fits in **~1.5 screens**, and the execution block + Up next are fully above the fold.

---

## 4. Setup — never a pop-up again

- Delete the automatic `"setup"` sheet path from `lifesium-day.tsx`. Today **never** opens a sheet without a tap.
- Program length, directions, wake time and morning protocol live in **Menu › Settings › Program** (a normal page, prefilled, saved once).
- First run only: if no program exists, Today shows one inline row "Set up your program ›" at the top of the Today list. It is not a modal.
- Planning the next day is `/plan` (LOT30 P3, already shipped). From 18:00 (Bangkok time), if tomorrow isn't planned, the Evening group shows "Plan tomorrow · 3 min ›" plus the 20:30 reminder (§9). Nothing pops up.
- Remove the daily "who are you becoming?" question (`{campaign}: who are you becoming?`) from any recurring flow. Directions are set once in Settings and edited when Gabriel chooses.

---

## 5. Shop — open now, even with 0 points

Build LOT30 P6 **now** (catalog, ledger, purchase, inventory), with these rules:

- Seed `life_shop_items` from the Bible `bank.items` + Gabriel's items from LOT30 P6 catalog table (cheat meal 200, dessert 150, movie, 2h gaming 400, half day off 1000, skip one 250, streak shield 800, loot key 250, cosmetics…). The seed is idempotent and runs in the migration, so the shop is **never empty** in prod.
- **All items are visible at 0 points.** Locked state shows the price, a progress bar `120 / 400 ⬢`, and "280 more". Buttons are disabled with an explanation, never hidden.
- Layout:
  - header with balance + "earned today";
  - "Next unlock" goal bar (cheapest item not yet affordable, or a pinned goal);
  - category chips (Food · Time off · Fun · Power-ups · Cosmetics);
  - 2-column grid of item cards (icon tile, name, price, state);
  - item sheet with description, rules (cooldown, Heat lock at 3), and hold-to-buy (800ms, haptic ramp);
  - "Inventory" tab with active timers;
  - "History" tab (ledger).
- Heat ≥ 3: grid visible, purchase disabled with "Shop locked · Heat 3. Cool down: 1 perfect day".
- Tests:
  - shop renders ≥ 10 items with an empty ledger;
  - purchase with insufficient balance → 409;
  - purchase writes −delta;
  - double-tap uses the same idempotency key → one purchase.

---

## 6. History — where the photos go

Build LOT30 P7 minimal now (enough to receive everything removed from Today):

- Tabs: **Day · Month · Character · Photos**.
- **Day:** a date scrubber (the old week strip lives here), the ring for that day, the checked list, points earned/spent that day, and the photos of that day (full-width carousel; tap = fullscreen with what it proved).
- **Month:** a calendar heatmap of execution %, the 30-day execution chart, points in/out, best streak.
- **Character:** rank, level ring, XP 30-day chart, skills hours, badges.
- **Photos:** a grid of all captures, filterable by campaign/type.
- The capture flow (Capture tab) saves to History. Today shows at most a tiny "📷 1" count chip on the related row, never the photo itself.
- Lives in Character › History. Reach it from Menu › Character, or by tapping 🔥 in the top bar.

---

## 7. Navigation — few big sections, like a game pause menu (overrides LOT30 tab bar + LOT31 earlier drafts)

> Codex had uncommitted shell/sidebar edits on 19/11 (`factory-shell.tsx`, `app-shell.tsx`, `lyfe.css`, `lifesium-page.tsx`, `tests/lyfe-layout.spec.ts`). Finish or stash them, then apply this section. It replaces the 30-link sidebar.

**Principle:** the app has **3 places**: **TODAY** (the daily screen), **＋ CAPTURE** (log anything) and **MENU** (the game). Menu = 7 big sections. Everything that used to be its own page becomes a **tab inside a section**. There are no nested link lists.

| Section | What's inside (tabs within the section) | Old routes folded in |
|---|---|---|
| **MAP** | Map · Places · Encounters | `/map`, missions atlas |
| **STORY** | Campaigns (Story menu, LOT30 P13) · Side Jobs · Completed | `/campaigns`, `/missions` |
| **CALENDAR** | Day · Week · Planned vs Done (§7b) | `/calendar`, `/calendrier`, `/agenda` → one page |
| **CHARACTER** | Stats (rank, skills, badges) · Body (training, weight, LOT30 P4) · History (Day/Month/Photos, §6) · Properties (house, vehicles, gear, `life_assets`) · Money (finance, vaults) · Inventory (shop items owned) | `/character`, `/body`, `/history`, `/properties`, `/finance`, `/habits`, `/captures` |
| **SHOP** | Shop · Inventory · Purchases | `/shop` |
| **BUSINESS** | Work (today) · Pipeline · Clients · Projects · Revenue · Studio (content factory: ideas, pieces, scraped…) | `/tasks`, `/clients`, `/projects`, `/revenue`, `/alerts`, all Factory content pages |
| **SETTINGS** | Program · Reminders & notifications · Haptics · Integrations (Google Calendar) · Agents · All pages (escape hatch list) | `/settings`, `/alfred`, `/agents`, … |

**Mobile (<768px):**
- Bottom bar has 3 items only: `TODAY` · big centre `＋` · `MENU`.
- MENU opens a full-screen black pause menu:
  - section names stacked in large white type (Anton, uppercase, 34px);
  - the selected section is a white bar with black text;
  - behind it, the section's art, dimmed, crossfades as you move through the list.
- Tapping a section opens it. Inside, the tabs are a horizontal pill row (black/white) and swipe left/right between tabs (GSAP Draggable + Inertia, snap, haptic tick per snap).
- The menu remembers the last section, so "Menu" then "Map" is always ≤2 taps.
- Back = swipe from the left edge or the top-left chevron.

**Desktop (≥1024px):**
- Left rail with **8 entries only** (Today + the 7 sections), icon + label, white-on-black selected state, collapsible to icons. This is the sidebar Gabriel wanted kept, now with sections not pages.
- Section tabs render as a top tab row in the main column.
- `Esc` opens the pause-menu overlay and arrow keys move through it.

**768–1023px:** the rail collapsed to icons + the bottom bar hidden.

**Rules:**
- No page may exist outside a section. Legacy routes redirect to `/<section>?tab=<tab>`. Keep the old URLs working via `next.config` redirects.
- Fix the root cause of the vanished menu: `.is-lyfe-screen > main > header { display:none }` removed the only trigger. Navigation must not depend on the old header.
- One logo on screen (rail on desktop, none on mobile).

**Test (Playwright):** at 390, 820, 1280 and 1440, from `/today`, reach Map, Character › History, Shop, Business › Work and Settings in ≤2 clicks/taps. The rail has exactly 8 entries. Every legacy route redirects to a section tab (no 404).

---

## 7b. ＋ Capture — log any action (replaces the photo-only capture sheet)

Capture becomes **"New action"**. A photo is optional proof, not the point. It's a bottom sheet, one screen, saved in under 10 seconds.

**1. Type selector (top, slides):**
- A horizontal snap carousel of big square tiles (icon + label), with the last 3 used first.
- Swipe with inertia; each snap = haptic tick + the tile scales up.
- Types (seed, editable in Settings), each mapped to its campaign:

| Type | Fields | Feeds |
|---|---|---|
| Workout | type (Push/Pull/Legs/Muay Thai/Run/Swim/Other), duration, intensity satisfaction 1-10 | OLYMPIAN, Body, LOT30 P4 quick log |
| Meal | which planned meal (or off-plan) | Diet, LOT30 P5 |
| Outreach | channel (IG/LinkedIn/Email), count of DMs | EMPIRE · Ten Thousand Doors |
| Call / Meeting | who (prospect/client picker), outcome | EMPIRE, Business pipeline |
| Value asset | title, link | EMPIRE · The Fifty |
| Video posted | platform, link (dedup with Factory pieces) | ICON · Omni Presence |
| Deep work | project, duration | Business |
| Pool | duration | Side Job · Pool Master (skill minutes) |
| Learning | skill (English, Thai, editing…), duration | Skills |
| Social | who/where, note | Networking skill |
| Habit | habit picker (morning habits, Aura → private) | streaks |
| Expense | amount, category | Character › Money |
| Other | title | — |

**2. Fields:** only the 1–3 fields of that type (above), plus:
- **Note** (optional, one line, expands);
- **Photo** (optional: camera/library; the vision agent still runs on it).

**3. Time:**
- Set automatically to **now** (or to the photo's EXIF time if a photo is attached), shown as `Today · 14:32 ✎`.
- Tap to edit: an iOS-style wheel (day · hour · minute).
- Types with duration also show start → end (end = start + duration, both editable).
- Time stored in UTC, displayed in Asia/Bangkok.

**4. Link:**
- Auto-suggested chip `→ Ten Thousand Doors` from the LOT30 P13 auto-assignment rules. Tap to change mission/task or unlink.
- If a planned Today action of the same type is still open, the chip says `✓ completes "Iron Hour"` and checks it on save.

**5. Save:**
- Tap Save → haptic + sound + `+N ⬢` toast + optimistic insert.
- Sheet closes, the History day updates, and the mission bar moves.

**Data:** new table `life_actions` (register in `db/factory-tables.json`, migration script):
- `id, type, title, note`;
- `started_at timestamptz, ended_at timestamptz null, duration_min int null, quantity numeric null, unit text null, meta jsonb`;
- `capture_id, mission_id, day_action_id, biz_task_id, workout_id, meal_id, calendar_event_id` (all nullable);
- `source ('capture'|'check'|'auto')`, `points int, private bool default false, idempotency_key unique, created_at, edited_at`.

**Every check on Today also writes a `life_actions` row** (`source='check'`), so there's ONE journal of everything done, with real times. History, Calendar and missions all read from it.

**Calendar correlation (Calendar section › Planned vs Done):**
- A day/week time grid with 2 lanes side by side:
  - **Planned:** Google Calendar events (existing `biz_calendar_events` + Google sync) + planned timed actions from `/plan`;
  - **Done:** `life_actions` blocks at their real start/end.
- **Auto-match:** an action overlaps an event (±30 min) and the type is compatible (keyword/type map: "gym"→Workout, "call"→Call, …) → linked (`calendar_event_id`), shown as a connecting line + ✓.
- **States:**
  - planned with no match → **Missed** (coral);
  - action with no event → **Unplanned** (grey);
  - matched but started > 30 min late → **Late** (gold).
- **Day summary:** `Planned 6 · Done 5 · On time 4 · Unplanned 3 · Focus hours 4h10`. These feed History › Day and the "Plan tomorrow" screen (it carries forward Missed items).
- **Google:** read-only by default. Settings toggle "Write my logged actions to a LYFE calendar" (off by default). Uses the existing Google Calendar OAuth (`/api/integrations/google-calendar/connect`).

**Privacy:** `Habit · Aura` actions have `private=true`: hidden from the Calendar's Done lane, any export, and AI context.

**Tests:**
- time defaults to now;
- EXIF time overrides;
- manual edit persists;
- the Today check writes `life_actions`;
- the match algorithm (overlap/late/missed/unplanned fixtures);
- private actions excluded;
- an idempotent double save creates one row.

---

## 7c. Capture logic: Gabriel says what it is, the AI only checks (BUG, ship first)

**Bug (19/11):** Gabriel photographed a place to log a date, and the app validated **Deep work**.

**Root causes (verified in code):**
1. `components/capture-sheet.tsx:12,32` defaults the type to **"Auto"**, so intent is never asked.
2. Even with a type picked, `lib/lifesium/vision.ts:analyzeCapture` sends the model **every open habit and active mission** and asks it to suggest matches. A café/place photo plausibly "matches" a deep-work or desk habit, and the model picks it.
3. `sanitizeVision` uses the **model's** `kind` before the user's `hintKind`, so the AI can overrule Gabriel.
4. `capture-sheet.tsx:78` **pre-ticks** every suggestion ≥ 0.6, so one tap on Apply awards something Gabriel never chose.
5. There is no "Date/Social" type at all, so the model can't pick the right answer.
6. There is no undo.

**New rule: Gabriel decides, the AI only hints.** The AI may **highlight** what it thinks the photo is, but it never selects anything. Gabriel picks the category and writes what it actually was.

### Capture sheet flow (Gabriel's spec, 19/11)

```
[ photo preview ]                       (AI analyses in the background)
CATEGORY  ← slides horizontally
 ( Social ) ( Work ) ( Gym ) ( Wellness ) ( Food ) ( Learning ) ( Content ) ( Errands ) ( Other )
              ╰ AI pick: a dashed white outline + small "AI" tag, NOT selected
WHAT WAS IT?  [ Dinner date at Kata Rocks…                    ]   ← note, Gabriel's words
TIME          Today · 19:42 ✎
COUNTS FOR    ( Ten Thousand Doors ) ( Iron Hour )   ← unticked chips, only after a category is picked
[ Save ]
```

1. **Category, chosen by Gabriel.**
   - It's a sliding row of 9 big chips: **Social · Work · Gym · Wellness · Food · Learning · Content · Errands · Other**. Last used first; there is no "Auto".
   - Each category has optional **sub-types** that appear after picking it (one row, also optional):
     - Social: date, friends, networking, family;
     - Work: outreach, call, deep work, value asset, admin;
     - Gym: push, pull, legs, muay thai, cardio, swim;
     - Wellness: sauna/spa, sleep, sun, meditation, Aura (private);
     - Food: planned meal, off-plan, cheat;
     - Learning: English, Thai, editing, reading;
     - Content: filmed, edited, video posted;
     - Errands: shopping, expense, admin;
     - Other.
   - §7b's type list maps onto these sub-types (its fields still apply, e.g. Gym → duration + satisfaction 1-10, Outreach → DM count).
   - Social › date is `private` by default (like Aura): not exported, not given to agents, and hidden in the Calendar Done lane unless opened.
2. **The AI highlight:**
   - When the vision result arrives (usually < 3 s), the chip it thinks fits gets a dashed outline + an "AI" tag, and the row scrolls it into view.
   - It is **never selected** and never changes what Gabriel already tapped.
   - If the AI is unsure (< 0.6), there's no highlight.
   - If Gabriel taps before the AI answers, the highlight still appears but doesn't move his selection.
3. **"What was it?" note.**
   - A free-text field, focused after picking a category, and placeholder from the AI's proposed title ("Dinner at a beach restaurant"), shown greyed. Gabriel's text is the truth and becomes the action title.
   - If he leaves it empty, the title = sub-type or category name, **not** the AI's guess (the AI title is only a placeholder; tap it to accept).
4. **Save without a category** is allowed: it's stored as category `other` / "Photo" with no reward, and can be fixed later from Character › History.
5. **"Counts for" chips:** appear only after a category is chosen, computed from category/sub-type + note (§ point 2 below), **all unticked**. Gabriel taps what it counts for.
### Rules behind it

2. **Candidates come from the category/sub-type, deterministically** (code, not AI): a mapping table `ACTION_TYPE → allowed habit categories / mission kinds / metric keys`.
   - Workout → gym/cardio habits + OLYMPIAN workout missions.
   - Outreach → `dms_sent`.
   - Date / Social / Place → **no** habits, only missions explicitly tagged `social`/`date`/`place`.
   - Deep work → deep-work habits + business missions.
   - The vision call receives **only those candidates**. A type with zero candidates simply logs the action (+ type's base points if any), with no AI matching.
3. **The AI can't change the category.**
   - The AI's guess is stored as `analysis.ai_category` (+ confidence) and used only for the dashed highlight.
   - The saved `category` is always Gabriel's tap. `sanitizeVision` must never overwrite it (today it overwrites `hintKind` with the model's `kind`).
   - No "are you sure?" popups: the highlight is the only hint.
   - The note is sent to the matcher with the category, so "call with Sami about the offer" under Work suggests the Call/pipeline chips. Only the code mapping decides which chips are allowed; the note only ranks them.
4. **Nothing is pre-ticked.**
   - Suggestions appear as unticked chips. Gabriel taps the ones he means.
   - Exception: the single deterministic link from §7b (the planned Today action of the **same type** he chose) may be pre-selected, because it comes from his own type choice and not from the AI.
5. **The AI's jobs are only:**
   - (a) a plausibility check (is this a real, fresh photo of that type → confidence/flags);
   - (b) extracting fields (weight from a scale screen, meal estimate, venue type, workout data from a watch screenshot);
   - (c) proposing a short title ("Dinner at …") that Gabriel can edit.
   - Rewrite `prompts/lifesium/agents/vision.md` accordingly: "You receive the type Gabriel chose and a short candidate list. Never propose another type. Never suggest items outside the list. When unsure, suggest nothing."
6. **Server-side enforcement** (the client can't bypass it):
   - `POST /captures` requires `type` (or saves as `photo`);
   - `/apply` rejects any target not in the type's candidate mapping (422 "Not compatible with Date").
7. **Undo:**
   - every applied capture/action can be undone for 24h from History or the toast ("Undo");
   - undo writes a reversing wallet ledger row (−points), deletes the habit log/mission progress and clears `usedFor`;
   - XP from an undone action is reversed via a dedicated `xp_reversal` event (awardXp stays non-negative for normal flows; add `reverseXp(sourceType, sourceId)`).
8. **Fix the existing wrong entry:** add a History item action "This was wrong → change type", which runs undo + re-logs with the correct type.

**Tests:**
- place photo + Social › date → zero habit suggestions, no Deep work;
- model thinks `work` while Gabriel picked `social` → stored category `social`, `ai_category: work`, no chip ticked;
- the AI highlight never sets the selection (UI test: no `aria-checked=true` before a tap);
- the note becomes the title; an empty note falls back to the sub-type name, not the AI title;
- suggestions are never pre-ticked;
- `/apply` with an incompatible target → 422;
- undo restores the wallet balance, XP and habit state;
- capture without a type → `photo`, no reward.

---

## 8. Haptics and sound — fire on tap, everywhere

- Rule: `haptic()` and the sound are called **synchronously as the first line of the click/pointerup handler**, before any `await`. Then update the UI optimistically. Then post. On error: rollback + `haptic("warning")`.
- Centralise: `CheckRow`, `HoldButton`, `Stepper`, `Scale10`, the tab bar, buy, and the celebration overlay all call haptics internally. No page calls `haptic()` by hand except for special patterns.
- iOS: the switch-input trick (`lib/client/haptics.ts`) only works on **iOS 18+ Safari / installed PWA**, inside a user gesture. Keep it.
  - Remove the `prefers-reduced-motion` early return for haptics (reduced motion ≠ no haptics). Add a Settings toggle "Haptics" (default on) instead.
  - Make `iosTick` use a `<label>` wrapping the input with `for`, and call `label.click()` synchronously. Multi-pulse patterns with `setTimeout` will not fire on iOS outside the gesture, so on iOS use a single tick for `tick` and two immediate ticks for `done` (no timers).
- Test page `/settings/haptics-test` (dev only) with one button per pattern, so Gabriel can verify on his iPhone.

---

## 9. Notifications — make them actually arrive

**Codex:**
1. Mount `PushToggle` in **Menu › Settings › Notifications** (LYFE kit styling). Show its state clearly: Not installed (with "Add to Home Screen" steps for iOS) · Not configured (server keys missing) · Blocked · Off · On. Add a "Send test" button.
2. On Today, if push is Off/Not installed, show one dismissible row at the top of the Evening group: "Turn on reminders ›" (shown once per week max).
3. Verify `app/api/cron/lifesium-day-reminders` is called by `scripts/scheduler.js` on Render (render.yaml worker), and that it sends:
   - Morning at wake time;
   - Up next 10 min before each planned timed action;
   - 20:30 plan tomorrow if not planned;
   - 22:30 day-close warning if < 100%.
   - Log each send in `life_reminders` (LOT30 P8 table) with status.
4. Add `GET /api/lifesium/push/status` (configured? subscriptions count, last send, last error) shown in Settings.

**VAPID keys are already set on Render (Gabriel, 19/11).**
- Codex verifies with `/api/lifesium/push/status` on prod (`configured: true`). If it's false, check the exact env var names the code reads (`VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- `NEXT_PUBLIC_*` is inlined at **build** time, so it needs a fresh deploy after it was added.
- If the scheduler worker sends pushes, it needs the keys too.

On the iPhone: Safari › the site › Share › Add to Home Screen. Then open the app from the icon → Menu › Settings › Notifications › On → Send test. Put these steps in `docs/lyfe-push-setup.md`.

---

## 10. Business (Work) — same game UI

`/tasks` (Work) moves into the LYFE shell (add it to `isLyfeScreen` routes) and uses the same kit:

- Top bar with the same wallet.
- Hero: an **EMPIRE ring** (today's business actions done / planned) + 3 stats: `DMs today 34/50` · `Calls booked 1` · `Value assets 2/50`.
- **Up next (business):** the next prospecting action. Acquisition actions always sort first. Builder/tooling tasks show the Tinkerer tax tag (`−50 ⬢/h`).
- Task list = CheckRows with points (`+20 ⬢`), client/campaign tag and due date. Checking a task writes the ledger + progresses the linked mission (Ten Thousand Doors / The Fifty via LOT30 P13 rules).
- Tabs: **Today · Pipeline · Clients · Projects**, reusing existing data and APIs (don't rewrite the business backend).
- A rewards strip shows the EMPIRE missions in progress with their medals.
- Business tasks flagged "today" also appear in Today's `Business` group (§3), as one shared source and not duplicated.

---

## 11. Map — pins that stay put

Replace the screen-grid clustering in `components/lyfe-map.tsx`:

- Use a **MapLibre GeoJSON source with `cluster: true`** (`clusterRadius: 48`, `clusterMaxZoom: 14`), with clusters and unclustered points drawn as **layers** (circle + symbol with category icons via `map.addImage` from the existing glyph SVGs), not DOM markers rebuilt on every zoom. Cluster click → `getClusterExpansionZoom`, then `easeTo`.
- If DOM markers are kept for the selected pin only, create it once and move it, never rebuild.
- Safehouse and the selected pin are separate non-clustered sources.
- Labels: symbol `text-field` with `text-optional: true` and collision detection, so they appear and disappear without moving pins.
- Pin anchor = `bottom` for drop-pins, `center` for round blips. Keep it consistent.
- Test: for 20 seeded pins, record each pin's `lngLat` at zoom 11, 13 and 15. They must be identical, and no marker element is recreated on zoom (spy on `Marker` constructor = 0 calls after first render).

---

## 12. Campaign menu

Then build **LOT30 P13** as specified (Story menu, campaign screen, mission detail, Tracked HUD, overlays, EMPIRE / ICON Omni Presence / OLYMPIAN Eighty-Two / Side Jobs Pool Master + AURA), using §1 rules. Entry points:
- the Today tracked strip;
- the sidebar "Campaigns" entry;
- Menu › Story;
- on mobile, long-press on the Today tab.

---

## 13. Order of work (one commit per step, screenshots at 390 + 1440 each time into `review/lot31/`)

0. §7c capture-logic hotfix (wrong points are being awarded): remove Auto, keep the user's type, filter candidates by type, no pre-ticks, undo.
1. §7 navigation: 3 places + 7-section menu + legacy redirects (fixes the vanished menu).
2. §8 haptics fix + §9 push check (VAPID already on Render).
3. §2 wallet ledger + top bar.
4. §5 shop, seeded and open.
5. §3 + §4 Today reset (removals + setup out of popup) + §6 History minimal (inside Character).
6. §7b ＋ Capture "New action" + `life_actions` + Calendar Planned vs Done.
7. §11 map clustering.
8. §10 Business › Work in the LYFE kit.
9. §12 Story section (LOT30 P13).
10. Then resume LOT30 from P4 (training, inside Character › Body).

## Definition of done

- [ ] Today at 390px shows only: top bar, execution block, Up next, Today list, tracked strip. No rivals, proof grid, charts, week strip or auto sheet.
- [ ] `grep -ri rival components app` → no rendered UI.
- [ ] Balance visible on every LYFE screen and Work, and it updates instantly on check.
- [ ] Shop shows ≥ 10 items with 0 points; locked states show "N more".
- [ ] Photos only in History; History has Day/Month/Character/Photos.
- [ ] Navigation = Today · ＋ · Menu (7 sections). Desktop rail has 8 entries; no page lives outside a section; legacy URLs redirect.
- [ ] Character contains Stats, Body, History, Properties, Money, Inventory as tabs.
- [ ] ＋ logs any action type in <10 s: sliding type selector, note, auto time (editable), auto mission link. Every Today check also writes `life_actions`.
- [ ] Calendar › Planned vs Done matches actions to Google events (matched / late / missed / unplanned).
- [ ] Haptic fires on iPhone (iOS 18+ installed PWA) on every check, verified via the haptics test page.
- [ ] Push "Send test" arrives on Gabriel's iPhone once VAPID is set.
- [ ] Map pins keep identical coordinates across zoom levels (test passes).
- [ ] Work uses the LYFE kit with points and EMPIRE progress.
- [ ] Campaign menu reachable from Today, the sidebar and Me.
- [ ] Side-by-side screenshots vs `design-reference/545/home-rings.jpg` committed in `review/lot31/compare-today.png`.
- [ ] `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run predeploy` all pass.

## Ask Gabriel (don't invent)

1. Business hero stats: are DMs/day 50, calls and value assets the right 3?
2. Which Work tasks earn how many points (default: acquisition 20, delivery 10, builder/tooling 0 + Tinkerer tax)?
3. Google Calendar on Render: are `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_CALENDAR_REDIRECT_URI` set? Without them, Planned vs Done only shows LYFE-planned actions. Check `/api/lifesium/push/status`-style: add `/api/integrations/google-calendar/status`.
4. Campaign art: generate the bright golden-hour images from `docs/lyfe-campaign-art-prompts.md` (Higgsfield). Until then, use the existing fallbacks.
