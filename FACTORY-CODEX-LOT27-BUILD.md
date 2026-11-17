# CODEX — LOT27 Build Prompt (copy-paste ready)

**Before:** `/today` TTFB ≤ 2s, LOT26 M0 done.  
**After:** `npm run validate:bible` ✓, jour parfait jouable, Heat opérationnel, EMPIRE campaign visible, shop achetable.  
**Run:** `npm run predeploy` before every push. Never `prisma db push` or `migrate`.

---

## 1. Migration: Tables (migration/add-lyfe-bible.js)

Idempotent. `IF NOT EXISTS`. Read: `lifesium-bible.json`.

**New tables:**
- `life_campaigns` (`key` PK, `name`, `type` text, `goal` text, `deadline` DATE null, `deadline_confirm` bool, `status` text)
- `life_seasons` (`key` PK, `index` int, `name`, `start` DATE, `end` DATE, `theme` text, `boss_key` text)
- `life_chapters` (`key` PK, `season_key` FK, `index` int, `name`, `start` DATE, `end` DATE, `goal` text)
- `life_encounters` (`key` PK, `place_hint` text, `parts` JSON array, `unlock` text)
- `life_encounter_progress` (`encounter_key` FK, `place_id` FK, `part` int, `done_at` timestamp)
- `life_collection_progress` (`collection_key` text, `place_id` FK, `day` DATE, unique(collection_key, place_id, day))
- `life_skills` (`key` PK, `hours` int default 0, `rank_index` int default -1)
- `life_skill_logs` (`id` PK, `skill_key` FK, `day` DATE, `hours` int, `extra` JSON, `created_at` timestamp)
- `life_heat_events` (`id` PK, `day` DATE unique, `delta` int, `reason` text, `heat_after` int, `created_at` timestamp)
- `life_vaults` (`key` PK, `pct` int, `balance_cents` bigint default 0)
- `life_vault_events` (`id` PK, `kind` text, `cents` bigint, `vault_key` FK, `ref` text, `created_at` timestamp)

**Alter existing:**
- `life_habits`: add `campaign_key` text default 'iron_discipline'
- `life_missions`: add `campaign_key` text default 'iron_discipline'
- `life_story_missions`: add `campaign_key` text default 'iron_discipline', add `kind` text default 'story'
- `life_challenge_templates`: add `campaign_key` text default 'iron_discipline'
- `life_places`: add `pin_type` text, add `zone_key` text, add `rarity` text, add `collection_key` text
- `life_xp_events`: add `breakdown` JSON (already in schema from LOT25)

---

## 2. Seed & Content (migration/seed-lifesium-bible.js)

**Idempotent** (upsert by key, never overwrite Gabriel's edits).

```javascript
const b = require('./data/lifesium-bible.json');

// Campaigns: INSERT ... ON CONFLICT DO UPDATE
// Seasons, Chapters: insert, keyed by key
// Habits: replace 20 from lifesium-content with 22 earn_daily rows
//   - Reuse names where match; upsert by name, keep active unless no logs
//   - Deactivate old ones only if zero logs, else keep inactive
// Story missions, templates: keyed by key; set campaign_key
// Side missions: insert as story_missions with kind='side', checklist=null (built by app)
// Encounters: insert with parts as JSON
// Skills: insert 9 rows (pool, swimming, muay_thai, etc.), hours=0, rank_index=-1
// Vaults: insert 5 rows (tax_buffer 25%, life 40%, invest 20%, fun 10%, arsenal 5%)
// Heat: seed day 2026-11-17 with heat_after=0 (day 1)
```

No `create_at` invention. All keys from `lifesium-bible.json`.

---

## 3. Prisma Schema Updates (prisma/schema.prisma)

Add models (shown below; prepend to existing schema):

```prisma
model Campaign {
  key              String   @id
  name             String
  type             String   // "main"|"campaign"|"big_quest"|"always_on"
  goal             String?
  deadline         DateTime?
  deadline_confirm Boolean  @default(false)
  status           String?
  meta             Json?
  createdAt        DateTime @default(now())
  @@map("life_campaigns")
}

model Season {
  key    String   @id
  index  Int
  name   String
  start  DateTime
  end    DateTime
  theme  String?
  bossKey String?
  createdAt DateTime @default(now())
  @@map("life_seasons")
}

model Chapter {
  key       String   @id
  seasonKey String
  index     Int
  name      String
  start     DateTime
  end       DateTime
  goal      String?
  createdAt DateTime @default(now())
  @@map("life_chapters")
}

model Encounter {
  key       String   @id
  placeHint String?
  parts     Json     // [{text, rarity}, ...]
  unlock    String?
  createdAt DateTime @default(now())
  @@map("life_encounters")
}

model EncounterProgress {
  id        String   @id @default(cuid())
  encounterKey String
  placeId   String
  part      Int
  doneAt    DateTime @default(now())
  @@map("life_encounter_progress")
}

model Skill {
  key       String   @id
  hours     Int      @default(0)
  rankIndex Int      @default(-1)
  createdAt DateTime @default(now())
  @@map("life_skills")
}

model SkillLog {
  id        String   @id @default(cuid())
  skillKey  String
  day       DateTime
  hours     Int
  extra     Json?
  createdAt DateTime @default(now())
  @@map("life_skill_logs")
}

model HeatEvent {
  id        String   @id @default(cuid())
  day       DateTime @unique
  delta     Int
  reason    String
  heatAfter Int
  createdAt DateTime @default(now())
  @@map("life_heat_events")
}

model Vault {
  key     String   @id
  pct     Int      // 25, 40, 20, 10, 5
  balanceCents BigInt @default(0)
  @@map("life_vaults")
}

model VaultEvent {
  id      String   @id @default(cuid())
  kind    String   // "income_split"|"transfer"|"spend"
  cents   BigInt
  vaultKey String
  ref     String?  // mission key, item key, etc.
  createdAt DateTime @default(now())
  @@map("life_vault_events")
}
```

Alter existing models:
- `Habit`: add `campaignKey String @default("iron_discipline")`
- `Mission`: add `campaignKey String @default("iron_discipline")`
- `StoryMission`: add `campaignKey String @default("iron_discipline")`, add `kind String @default("story")`
- `ChallengeTemplate`: add `campaignKey String @default("iron_discipline")`
- `Place`: add `pinType String?`, add `zoneKey String?`, add `rarity String?`, add `collectionKey String?`
- `XpEvent`: ensure `breakdown Json?` exists

Then: `npx prisma generate`

---

## 4. Heat Engine (lib/lifesium/heat.ts — new file)

```typescript
import { db } from '@/lib/db';

export async function getCurrentHeat(day: string): Promise<number> {
  // day = 'YYYY-MM-DD' (Bangkok time)
  const event = await db.heatEvent.findUnique({ where: { day: new Date(day) } });
  return event?.heatAfter ?? 0;
}

export async function applyHeatDelta(day: string, reason: string, delta: number): Promise<number> {
  const prev = await getCurrentHeat(day);
  const next = Math.max(0, Math.min(5, prev + delta));
  
  await db.heatEvent.upsert({
    where: { day: new Date(day) },
    create: { day: new Date(day), delta, reason, heatAfter: next },
    update: { delta, reason, heatAfter: next },
  });
  
  return next;
}

export async function isPerfectDay(day: string): Promise<boolean> {
  // All core habits validated before midnight
  const core = await db.habit.findMany({ where: { active: true, ... core filter from bible } });
  for (const h of core) {
    const log = await db.habitLog.findFirst({
      where: { habitId: h.id, createdAt: { gte: startOfDay(day), lt: endOfDay(day) } },
      orderBy: { createdAt: 'desc' },
    });
    if (!log) return false;
  }
  return true;
}

export async function checkDayScore(day: string): Promise<{ perfect: boolean; heat: number }> {
  const perfect = await isPerfectDay(day);
  let heat = await getCurrentHeat(day);
  if (perfect) heat = Math.max(0, heat - 1);
  else heat = Math.min(5, heat + 1); // Missed day
  
  if (heat === 5) {
    // Emit Redemption mission
    await emitRedemption();
  }
  
  return { perfect, heat };
}
```

Called by scheduler at 04:00 Bangkok time (cron job in scripts/scheduler.js or Render worker).

---

## 5. Points & Multiplier (lib/lifesium/engine.ts — extend LOT25)

```typescript
export function computeMultiplier(perfectDayStreak: number): number {
  if (perfectDayStreak >= 30) return 2;
  if (perfectDayStreak >= 14) return 1.5;
  if (perfectDayStreak >= 7) return 1.25;
  if (perfectDayStreak >= 3) return 1.1;
  return 1;
}

export function computeReward(input: {
  base: number;
  streakDays: number;
  verified: boolean;
  mode?: string;
  heat?: number;
}): { pts: number; xp: number; breakdown: Record<string, number> } {
  let breakdown: Record<string, number> = { base: input.base };
  let pts = input.base;
  let xp = input.base;
  
  if (input.heat === 5) {
    // Multiplier resets on Busted
    breakdown.multiplier = 1;
  } else {
    const mult = computeMultiplier(input.streakDays);
    breakdown.multiplier = mult;
    pts *= mult;
    xp *= mult;
  }
  
  if (input.verified) {
    breakdown.verified = 0.1 * pts; // 10% crit bonus (LOT25)
    pts += breakdown.verified;
  }
  
  // Soft cap: >450 pts or >900 XP in a day → ×0.25 for the overflow
  // (keep under cap; track in breakdown)
  
  return { pts: Math.round(pts), xp: Math.round(xp), breakdown };
}

// awardXp: unchanged from LOT25 (only writer, refuses negative, idempotent)
```

---

## 6. Shop & Vaults (lib/lifesium/shop.ts — extend LOT25)

```typescript
export async function buyItem(itemKey: string, userId: string) {
  const item = b.bank.items.find((i) => i.key === itemKey);
  if (!item) throw new Error('Item not found');
  
  const heat = await getCurrentHeat(todayBangkok());
  if (heat >= 3) throw new Error('Shop locked at Heat 3+');
  
  if (item.real_money) {
    const fun = await db.vault.findUnique({ where: { key: 'fun' } });
    if (fun.balanceCents < item.cost * 100) throw new Error('Not enough Fun Vault');
  }
  
  const char = await db.character.findUnique({ where: { id: userId } });
  if (char.totalPoints < item.cost) throw new Error('Not enough points');
  
  // 24h reflection if cost >= 500 (LOT25)
  if (item.cost >= 500) {
    const purchase = await db.purchase.create({
      data: { itemKey, userId, status: 'reflecting', reflectUntil: now() + 24h, pricePoints: item.cost },
    });
    return { status: 'reflecting', purchaseId: purchase.id };
  }
  
  // Spend immediately
  await db.walletEvent.create({
    data: { kind: 'spend', points: -item.cost, refType: 'shop', refId: itemKey },
  });
  
  return { status: 'spent', itemKey };
}
```

---

## 7. Campaigns & Missions

**Endpoints:**
- `GET /api/lifesium/campaigns` → list 5, with bars (progress % vs target)
- `POST /api/lifesium/campaigns/:key/mission/:missionKey` → complete mission, award points/xp, update campaign progress
- `GET /api/lifesium/today` (LOT26 M0 optimization) → aggregate: score, heat, streak, top 3 missions, side quest, campaigns

---

## 8. Tests (tests/bible.test.ts — new file)

```typescript
import { validateBible } from '../scripts/validate-bible';

describe('LOT27 Bible', () => {
  test('validate:bible passes', () => {
    expect(validateBible()).toBeNull();
  });
  
  test('perfect day = 505 or 475', () => {
    const core = b.earn_daily.filter((h) => h.core);
    const all = core.reduce((s, h) => s + h.pts, 0) + 100; // +100 bonus
    expect([505, 475]).toContain(all);
  });
  
  test('multiplier x1.1 / x1.25 / x1.5 / x2 at days 3/7/14/30', () => {
    expect(computeMultiplier(3)).toBe(1.1);
    expect(computeMultiplier(7)).toBe(1.25);
  });
  
  test('heat = 0–5, locked at 3, Busted at 5', () => {
    // heat + perfect = -1, heat + miss = +1, clamped 0–5
  });
  
  test('shops locked at heat >= 3', () => {
    // try to buy at heat 3 → error 'locked'
  });
  
  test('generator: raretés ~60/25/12/3', () => {
    // 10k samples, graine fixe, verify distribution
  });
  
  test('campaign_key unique per mission/habit', () => {
    // no mission belongs to 2 campaigns
  });
});
```

Then: `npm run test` ✓

---

## 9. Validation

```bash
npm run validate:bible          # check bible.json
npm run db:check-boundary       # no nerve_* touched
npx tsc --noEmit                # types
npm run build                   # production build
npm run predeploy               # clean room build
npm run test                    # all tests ✓
```

If all green: commit + push.

---

## Done

User can play one day: validate habits, see streak/multiplier, see Heat, buy item in shop, see campaign bar move. Moteur live. Heat live. EMPIRE visible. 

No invention: all data from `lifesium-bible.json`.
