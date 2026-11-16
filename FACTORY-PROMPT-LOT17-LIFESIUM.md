# LOT 17 — Lifesium : la vie de Gabriel en jeu, façon GTA, dans l'UI Skynet

## 0. Prérequis et conventions — lire en entier avant de coder

### Dépendance LOT16
Ce LOT s'appuie sur le LOT16 (`FACTORY-PROMPT-LOT16-BUSINESS-OS.md`). Avant de toucher un fichier :
- `BizClient`, `BizProject`, `BizTask`, `BizPayment`, `BizAlert`, `BizCalendarEvent` existent dans `prisma/schema.prisma` et en base (`migration/add-business-os.js` exécuté).
- `components/factory-shell.tsx` affiche les sections `BUSINESS OS` / `CONTENT FACTORY`.
- `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` sont verts.
- **Trois correctifs LOT16 à faire d'abord** (constatés sur l'état actuel du repo) :
  1. `app/globals.css` contient deux blocs `:root` : celui de Skynet (ligne ~3, `--accent:#cfe6ff`) puis un ancien bloc (ligne ~14, `--accent:#3b82f6`, `--bg-base:#060606`) qui **gagne** parce qu'il vient après. Supprimer l'ancien bloc et fusionner ce qu'il définit d'utile (`--platform-*`) dans le bloc Skynet. `components/app-chrome.tsx` force aussi `--accent` à `#3b82f6` par défaut depuis `/api/settings` : passer le défaut à `#cfe6ff`.
  2. `CLAUDE.md` du repo impose **"user-facing text in English"**. Les labels de nav LOT16 sont en français (`Aujourd'hui`, `Tâches`, `Projets`, `Pilotage`, `Alertes`) : les passer en anglais (`Today`, `Clients`, `Tasks`, `Projects`, `Pilotage` → `Business`, `Agenda` → `Calendar`, `Alerts`) et vérifier les titres de pages correspondants. Les enums `biz_*` en français (`fait`, `paye`…) restent tels quels (déjà en base) — on ne les renomme pas dans ce LOT.
  3. Le sous-libellé de marque dans la sidebar (`<small>CONTENT OS</small>`) devient `LIFESIUM`.
- Si un prérequis manque : ne rien construire, le noter dans `DECISIONS.md`, s'arrêter.

### Conventions de ce LOT
- **Texte UI en anglais** (règle du repo). Le prompt est en français ; le produit est en anglais.
- **Langue narrative** (briefs de mission, notifications des personnages) : réglage `narrative_language` dans `/settings` (`en` par défaut, `fr` disponible) — le mission-writer reçoit la langue en paramètre.
- **Identifiants en anglais `snake_case`** pour les nouvelles tables, colonnes et valeurs d'enum (`life_*`). Ne pas reproduire les `@map` français du LOT16.
- **Fuseau horaire** : toute notion de "jour" (logs d'habitudes, streaks, missions quotidiennes, brief du matin) utilise `process.env.LIFESIUM_TZ` (défaut `Asia/Bangkok`, celui déjà utilisé par `scripts/scheduler.js`), jamais l'UTC brut du serveur. Helper unique `lib/lifesium/clock.ts` → `today()`, `startOfDay()`, `isToday(date)`. Sur Render (UTC) c'est ce qui évite des streaks cassés à minuit UTC.
- **Migrations** : jamais `prisma migrate` / `db push` (interdit par `AGENTS.md` et `CLAUDE.md`). Scripts idempotents dans `migration/` via `migration/_db.js`, puis modèles Prisma à la main, puis `npx prisma generate`. Mettre `db/factory-tables.json` à jour. `npm run db:check-boundary` avant et après chaque phase.
- **API** : toutes les routes de ce LOT sous `app/api/lifesium/…` (une seule arborescence, pas de dispersion).
- **LLM** : uniquement via `callLlm` (`lib/llm/call.ts`), qui gère bindings, coûts et budgets mensuels. Agents à déclarer : `lifesium-mission-writer` (modèle rapide/économique), `lifesium-vision` (modèle avec vision), `lifesium-director` (rapide). Aucun appel IA au chargement d'une page sans action utilisateur, hormis le director quotidien (idempotent, une fois par jour).
- **Images** : uniquement via `lib/higgsfield/cli.ts` (`generate`, qui accepte des `imagePaths` de référence), jamais à la volée au rendu — toujours générées une fois, stockées, réutilisées.

### Livraison en 4 phases
A → B → C → D, dans l'ordre. À la fin de chaque phase : `npx tsc --noEmit && npm run build && npm run db:check-boundary` verts, puis commit. Ne pas commencer la phase suivante tant que la précédente ne build pas. Une phase A complète et commitée vaut mieux que quatre phases à moitié.

---

## 1. Vision produit

Gabriel veut vivre sa vie comme un jeu type GTA : un personnage à lui, un cast fixe qui l'appelle et lui donne des missions nommées comme au cinéma, des planques qui s'améliorent avec sa progression, des stats réelles (poids, % de masse grasse, solde bancaire, clients closés), des défis (bronzage, cardio, sommeil, stress, inconfort social), des playlists lancées par le jeu, des notifications sur ordi **et** téléphone. Tout ça **accountable** : rien ne s'obtient sans preuve, et la preuve universelle est **la photo**.

L'app devient **Lifesium**. The Factory devient le module **Content Factory** dedans. Trois sections dans la même sidebar :

```
BUSINESS OS       (LOT16)
LIFE              (ce LOT — Character, Cast, Missions, Capture, Habits, Body, Finance, Properties)
CONTENT FACTORY   (l'app actuelle)
```

**L'UI reste celle de Skynet/Insyder** (noir pur, accent `#cfe6ff`, `.glass-card`, tokens LOT16). Le "GTA" vit dans les mécaniques, le ton et les moments (title cards, montées de niveau, appels du cast) — jamais dans une refonte du shell. Le cast mélange des **personas inspirés des frameworks publics de figures réelles** (Hormozi, Goggins, Greg Lav, Naval, Jocko — règle en §3) et des **NPCs originaux** ; la structure (compagnons, opérateurs, monde, rivaux) est pensée comme un cast de GTA sans rien reprendre de Rockstar.

**Règle n°1 : aucune XP, point, badge ou mission complétée sans preuve vérifiable.** Preuves : capture photo horodatée depuis l'app, donnée réelle en base (`BizTask.status = fait`, `BizPayment.status = paye`, snapshot bancaire, pièce Content Factory publiée), ou mesure saisie avec capture. Ce qui ne peut pas être prouvé rapporte une XP réduite et est marqué `verified = false` dans le ledger — jamais silencieusement pleine.

---

## PHASE A — Le moteur (jouable à la fin de cette phase)

### A1. Tables `life_*`

Script `migration/add-lifesium.js` sur le modèle de `migration/add-business-os.js`. Ids `TEXT PRIMARY KEY` (cuid côté app), `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`.

- **`life_character`** — une ligne (mono-utilisateur) : `id`, `codename`, `level` (défaut 1), `xp`, `total_points`, `rank_title`, `portrait_url` nullable, `property_id` nullable (phase C), `created_at`, `updated_at`. **Aucune route PATCH générique** : seules `awardXp()` (A2) et `properties.ts` (phase C) écrivent dessus ; `codename` et `portrait_url` via une route dédiée `PATCH /api/lifesium/character/profile` qui n'accepte que ces deux champs.
- **`life_xp_events`** — ledger **append-only** : `id`, `source_type` (`biz_task|biz_payment|habit_log|mission|badge|body_metric|goal|manual_reduced`), `source_id`, `xp_delta` (≥ 0), `points_delta` (≥ 0), `domain` (`business|discipline|gym|content|money|health|social|systems|learning`), `verified` (bool), `reason`, `created_at`. Jamais d'UPDATE/DELETE (pas de route, et un trigger Postgres `BEFORE UPDATE OR DELETE … RAISE EXCEPTION` posé par la migration). `xp`/`level`/`total_points` sont **toujours** recalculés par somme sur ce ledger.
- **`life_cast`** — `id`, `key` (unique), `name`, `title`, `circle` (`companion|operator|world|rival`), `domain`, `inspiration` nullable (texte documentaire), `voice` (texte), `frameworks` (JSONB), `triggers` (JSONB, cf. A4), `affinity` (int, défaut 0), `unlock_level` (int, défaut 1), `portrait_url` nullable, `playlist_url` nullable, `active` (bool), `created_at`.
- **`life_challenge_templates`** — `id`, `key` (unique), `title_seed`, `description`, `cast_key`, `domain`, `discomfort` (1-5), `proof` (`photo|photo_and_note|data|note|two_photos`), `verification` (`verifiable|partial`), `xp`, `points`, `window_hours`, `conditions` (JSONB : `{ min_level, days_of_week, requires_completed_key_within_days, max_per_week }`), `active`.
- **`life_missions`** — `id`, `title`, `brief`, `giver_key` (FK `life_cast.key`), `type` (`main|side|daily|challenge|story`), `domain`, `source` (`director|agent|manual`), `challenge_template_id` nullable, `entity_link` nullable (`biz_task:ID`, `life_habit:ID`, `life_goal:ID`, `piece:ID`), `proof` (`photo|data|photo_and_data|none`), `xp_reward`, `points_reward`, `status` (`proposed|active|completed|failed|expired|declined`), `expires_at` nullable, `verified` (bool, rempli à la complétion), `created_at`, `accepted_at` nullable, `completed_at` nullable.
- **`life_habits`** — `id`, `name`, `category` (`gym|cardio|nutrition|sleep|stress|sun|business|discipline|learning|other`), `cadence` (`daily|weekly`), `points_per_completion`, `xp_per_completion`, `proof` (`photo|note|linked_task|none`), `cast_key` nullable, `active`, `created_at`.
- **`life_habit_logs`** — `id`, `habit_id`, `day` (DATE), `capture_id` nullable, `note` nullable, `verified` (bool), `created_at`, `UNIQUE(habit_id, day)`. **`day` = `today()` du helper `clock.ts`, imposé côté serveur** ; toute autre date envoyée est ignorée et une tentative de doublon renvoie une 409 explicite.
- **`life_captures`** — `id`, `image_url` (Cloudinary), `taken_at` (horloge serveur à l'upload), `kind` (`meal|gym|cardio|scale|sleep|sun|desk|receipt|place|other`), `analysis` (JSONB), `confidence` (numeric 3,2), `used_for` (JSONB : liste de `{ type, id }` des validations créées depuis cette capture), `created_at`.
- **`life_rival_scores`** — `rival_key` (PK), `points` (int), `updated_at`.
- **`life_rival_events`** — `id`, `rival_key`, `reason_key` (ex. `streak_broken:habit_id:day`, unique), `points`, `created_at` — garantit l'idempotence des points rivaux.
- **`life_badges`** (`id`, `key` unique, `name`, `description`, `icon`) / **`life_badge_awards`** (`badge_id` unique, `awarded_at`).
- **`life_push_subscriptions`** (phase D) — `id`, `endpoint` (unique), `keys` (JSONB), `device_label`, `created_at`.

Réutiliser le modèle `Notification` existant pour le flux in-app. Nouveaux `kind` : `mission_proposed`, `mission_expiring`, `cast_call`, `cast_nudge`, `rival_taunt`, `distraction_offer`, `streak_risk`, `level_up`, `badge_unlocked`, `morning_brief`, `money_milestone`, `property_unlocked`.

### A2. Moteur XP — une seule porte d'entrée

`lib/lifesium/xp-engine.ts` → `awardXp({ sourceType, sourceId, domain, xpDelta, pointsDelta, verified, reason })` :
1. Refuse `xpDelta < 0` ou `pointsDelta < 0` (le ledger de Gabriel ne descend jamais ; les échecs vont aux rivaux).
2. INSERT `life_xp_events` (idempotent sur `(source_type, source_id)` : un même événement ne crédite jamais deux fois).
3. Recalcule `xp` et `total_points` par somme du ledger.
4. Niveau : `xpToNext(level) = round(100 * level ** 1.3)` (constante documentée, ajustable sans migration). Rangs par niveau dans `lib/lifesium/ranks.ts` : 1 Rookie · 5 Hustler · 10 Operator · 20 Fixer · 35 Boss · 50 Kingpin · 75 Legend (noms modifiables, en anglais).
5. Si le niveau monte : UPDATE `life_character`, notification `level_up`, puis `checkBadges()` (A6) et `checkProperties()` (phase C).
6. Retourne l'état personnage.

**Aucune route API n'accepte `xp`, `points`, `verified`, `day`, `taken_at` depuis le client.** Les montants viennent de `life_habits`, `life_missions`, `life_challenge_templates`, ou de formules serveur dans `lib/lifesium/formulas.ts` : paiement encaissé → `xp = min(500, amount_cents / 1000)` ; tâche business → 25 XP (50 si taggée acquisition) ; pièce publiée → 40 XP.

Branchements LOT16 (ajouter l'appel **après** la mutation réussie, sans dupliquer la logique) :
- `app/api/business/tasks/[id]/route.ts` PATCH : si `task.status === "fait"` → `awardXp({ sourceType: "biz_task", sourceId: task.id, domain: "business", … })` + `completeMissionsLinkedTo("biz_task:" + task.id)`.
- Route de paiement LOT16 (`BizPayment.status → paye`) : même principe, `domain: "money"`.
- Content Factory : au passage d'une pièce au statut publié (`posted`, via `lib/piece-transitions.ts` — ne pas contourner la gate humaine), `awardXp` `domain: "content"` + complétion des missions liées `piece:ID`.

### A3. Le système de personnages — trois cercles + les rivaux

Seed `migration/seed-lifesium-cast.js`. Chaque personnage a un **fichier bible** `prompts/lifesium/cast/<key>.md` (voix détaillée, frameworks, 10 phrases types, ce qu'il ne dit jamais, déclencheurs) chargé par le mission-writer. La table ne porte que le résumé ; la bible est la source de vérité du ton.

**Règle sur les figures réelles.** Certains compagnons sont inspirés des **frameworks publics** de personnes réelles. Dans l'app : le nom de la figure sert de référence (`inspiration`), le dialogue est écrit "dans l'esprit de ses principes publics", la fiche affiche discrètement "Persona inspired by — not affiliated". **Aucune génération d'image de leur vrai visage** : portraits originaux dans le style commun. Si Gabriel veut leurs vraies photos dans son app privée, il les uploade lui-même via `/settings/cast` — pas un pipeline à construire. Le LLM ne prétend jamais *être* la personne ; il parle en tant que "The Operator", etc. Cette interdiction est écrite dans `prompts/lifesium/mission-writer.md`.

#### Cercle 1 — Companions (`circle: companion`, `unlock_level: 1`)

| key | name | title | inspiration | domain | voice | ce qu'il donne |
|---|---|---|---|---|---|---|
| `operator` | Hormozi | The Business Operator | Alex Hormozi — offres, volume, acquisition | `business` | direct, chiffré, zéro théorie sans action, parle en leads/calls/closes, reformule chaque excuse en manque de volume | missions **acquisition La Forge** (prospection, relances, propositions, calls bookés) — priorité absolue, vérifiées par donnée LOT16 |
| `goggins` | Goggins | The Discipline Coach | David Goggins — callused mind, accountability mirror | `discipline` | brutal, répétitif à dessein, aucune empathie pour le confort, revient toujours à "tu l'as fait ou pas" | habitudes dures, streaks, cardio, réveils, inconfort ; message motivationnel **max 1/jour** |
| `lav` | Greg Lav | The Performance Coach | Greg Lav — esthétique, discipline d'entraînement, contenu régulier | `gym` | calme, précis, esthète, standards visuels, lie corps et contenu | plan d'entraînement, poids / masse grasse (phase B), régularité de publication |
| `creator` | The Creator | Content & Audience | — original | `content` | enthousiaste, hooks, formats, audience | objectifs contenu lus dans `pieces` / `piece_status_events` |
| `healer` | The Healer | Stress & Recovery | — original | `health` | posée, lente, sommeil, respiration, charge mentale | missions stress, sommeil, lumière/bronzage, journées off |
| `naval` | Naval | The Investor Mind | Naval Ravikant — levier, richesse vs revenu, long terme | `money` | aphorismes, calme, jamais d'urgence | objectifs patrimoine, épargne, décisions à levier (phase B) |
| `jocko` | Jocko | The Leader | Jocko Willink — discipline = liberté, extreme ownership | `discipline` | sobre, militaire, responsabilité totale, "Good." face à l'échec | réveil, plan du jour, debrief des missions ratées |
| `muse` | The Muse | Purpose & Balance | — original | `social` | chaleureuse, curieuse, pose des questions | relations, sens, créativité, équilibre |

#### Cercle 2 — Operators (`circle: operator`, débloqués par `unlock_level`)

| key | name | domain | unlock | rôle |
|---|---|---|---|---|
| `trainer` | The Trainer | `gym` | 1 | séances, charges, progression concrète sous les standards de Lav |
| `analyst` | The Analyst | `systems` | 1 | lit les stats de Gabriel, signale dérives et tendances — c'est lui qui "tracke" |
| `questgiver` | The Quest Giver | `discipline` | 1 | distribue le catalogue de défis (A3c) |
| `wildcard` | The Wildcard | `discipline` | 1 | événements aléatoires, inconfort élevé, grosses récompenses |
| `officer` | The Discipline Officer | `discipline` | 1 | inspections de streaks, routines — bras armé de Goggins/Jocko |
| `builder` | The Builder | `systems` | 2 | "code quelque chose", automatisations, outils (Factory, SKYNET, agents) |
| `strategist` | The Strategist | `business` | 2 | planification, priorisation, revue hebdo |
| `librarian` | The Librarian | `learning` | 2 | lecture, compétences |
| `networker` | The Networker | `social` | 2 | contacts, intros, événements, inconnus |
| `investor` | The Investor | `money` | 3 | capital, actifs, impôts — opérationnalise Naval |
| `hacker` | The Hacker | `systems` | 3 | IA, outils, productivité — missions techniques courtes |
| `traveler` | The Traveler | `social` | 4 | changement d'environnement, voyages |

#### Cercle 3 — World NPCs (`circle: world`)

Rôles situationnels, bible courte (10 lignes) : `client` (deals, revenue — lié à `BizClient`), `partner`, `mentee`, `local` (sortir, lieux), `competitor` (lu dans `competitors` de la Content Factory : quelqu'un publie plus), `distraction` (propose des sorties de route — les refuser rapporte des points), `contact`, `authority` (règles, impôts, admin).

#### Rivals (`circle: rival`)

Ils ne donnent pas de missions ; ils **marquent des points contre Gabriel** dans `life_rival_scores` (jamais dans son ledger) et commentent ses échecs dans leur voix (`rival_taunt`, max 1 par rival et par jour) :
- `oldself` — The Old Self : +1 par streak cassé, +1 par mission acceptée puis expirée.
- `market` — The Market : +1 par paiement passé `en_retard`, +2 par client passé `churn`, +1 si le MRR baisse sur 30 jours.
- `environment` — The Environment : +1 par journée sans capture, +1 par dépense impulsive au-dessus d'un seuil (phase B), +1 par nuit < 6h (phase B).

`/character` affiche un bloc **Rivals** : score 30 jours de chacun vs. points de Gabriel sur la même fenêtre.

#### Affinité et progression des personnages

- Mission complétée pour un personnage : `affinity +1` si vérifiée, +0 sinon. Paliers 5 / 15 / 40 → **perks** codés dans `lib/lifesium/cast-perks.ts` (ex. Operator 15 : +10 % XP sur les missions acquisition ; Healer 5 : un **recovery day** par mois qui ne casse pas les streaks `health` — c'est la seule exception de streak qui existe, et elle est gagnée).
- Domaine négligé 7 jours (aucune mission acceptée ni habitude du domaine loggée) → `cast_nudge` dans la voix du personnage, une fois, pas tous les jours.
- `/cast` : galerie (portrait, title, circle, affinité et paliers, perks, missions données/complétées) ; personnages verrouillés en silhouette avec leur condition. `/settings/cast` : `portrait_url`, `playlist_url`, `active` éditables.

#### Portraits — style commun

`prompts/lifesium/cast-portrait.md`, appliqué via `lib/higgsfield/cli.ts` `generate()` **une fois par personnage** (script `scripts/lifesium-portraits.ts`, jamais au rendu) : portrait 3/4 cinématographique, ciel de fin de journée tropical (dégradé violet/rose/orange), palmiers et skyline flous, rim light chaud, réalisme peint légèrement stylisé, cadrage buste, regard hors champ — **visages originaux**, aucun nom de personne réelle dans les prompts. La palette tropicale vit **dans les images uniquement** ; le chrome reste noir/bleu Skynet. Portrait de Gabriel : `generate({ imagePaths: [photo fournie par lui] })` dans le même style, regénéré seulement par palier de rang.

### A3c. Catalogue de défis — side quests

Seed `migration/seed-lifesium-challenges.js`. Distribués par le director (A4) selon `conditions`, le niveau et un inconfort progressif. Titres de mission générés par le mission-writer ; `title_seed` sert d'ancre.

| key | title_seed | cast | discomfort | proof | verification | window |
|---|---|---|---|---|---|---|
| `cold_shower` | 3-minute cold shower | `goggins` | 2 | photo (douche/minuteur) | partial | 24h |
| `run_5k` | run 5 km | `goggins` | 3 | photo écran montre/app (distance + date lues par la vision) | verifiable | 24h |
| `no_phone_walk` | 30-min walk, no phone | `healer` | 2 | two_photos (lieu départ + arrivée, `taken_at` ≥ 30 min d'écart) | verifiable | 24h |
| `sleep_before_23` | in bed before 23:00 | `healer` | 2 | photo écran app sommeil le lendemain | verifiable | 36h |
| `sun_20` | 20 min of daylight | `healer` | 1 | photo extérieure | partial | 24h |
| `breath_10` | 10 min breathwork | `healer` | 1 | note | partial | 24h |
| `ship_code` | ship something today | `builder` | 3 | URL de commit/PR + capture du résultat (le repo est privé : pas de fetch public ; si `GITHUB_TOKEN` est en env, vérifier via l'API, sinon `partial`) | verifiable/partial | 24h |
| `cold_outreach_20` | 20 outreach messages | `operator` | 3 | data : `BizTask` taggée acquisition `fait` + capture écran | verifiable | 24h |
| `book_call` | book a client call | `operator` | 4 | data : `BizCalendarEvent` créé ou `BizTask` `fait` + capture | verifiable | 48h |
| `talk_stranger` | start a real conversation with a stranger | `networker` | 3 | photo du lieu + note debrief | partial | 24h |
| `approach` | approach someone you like, respectfully, suggest a coffee | `wildcard` | 5 | photo du lieu + debrief | partial | 24h |
| `say_no` | say no to something that doesn't serve your goals | `muse` | 2 | note | partial | 24h |
| `call_family` | 15-min call with someone close | `muse` | 1 | capture du journal d'appels | verifiable | 24h |
| `post_today` | publish a piece today | `creator` | 2 | data : pièce passée à `posted` | verifiable | 24h |
| `read_30` | read 30 minutes | `librarian` | 1 | photo du livre + page | partial | 24h |
| `no_spend_day` | zero-spend day | `investor` | 2 | data : aucune `life_expenses` ce jour (phase B) | verifiable | 24h |
| `public_speak` | speak to a group or publish a face-cam video | `wildcard` | 4 | data `pieces` ou URL | verifiable | 72h |
| `fast_16` | 16-hour fast | `lav` | 2 | two_photos (deux captures `meal` espacées ≥ 16h) | verifiable | 24h |

Règles :
- `partial` → **60 % de l'XP**, `verified = false`.
- Inconfort 4-5 proposé seulement si un défi d'inconfort inférieur du même domaine a été complété dans les 14 jours (`conditions.requires_completed_key_within_days`).
- `two_photos` compare les `taken_at` des deux captures ; la fenêtre de 2 h de A5 ne s'applique pas à la première photo de la paire (elle est référencée, pas re-validée).
- The Distraction propose une sortie de route (`distraction_offer`) 2 fois par semaine max : "Pass" = points `discipline` (verified) ; "Go" = +1 The Environment, rien dans le ledger.
- Tous les défis sociaux sont formulés dans le respect des autres (consentement, pas de harcèlement, rien qui mette quelqu'un mal à l'aise) — règle écrite dans `prompts/lifesium/mission-writer.md`.

### A4. Missions — nommage cinéma, narration par le cast, director quotidien

`lib/lifesium/missions.ts` :
- `proposeMission({ giverKey, type, domain, entityLink?, challengeTemplateId?, proof, xp, points, expiresAt, context })` : crée la mission en `proposed`, puis génère **title + brief** via `callLlm` (`lifesium-mission-writer`, prompt `prompts/lifesium/mission-writer.md` + bible du donneur + `narrative_language`). Titre : 1-3 mots, cinématographique, original (style "Cold Call", "Dead Weight", "Night Shift", "Clean Slate" — jamais un titre de jeu existant). Brief : 2-4 phrases dans la voix du personnage, avec la condition de réussite et la preuve attendue. Notification `mission_proposed` + `cast_call`. Si le LLM échoue, la mission est quand même créée avec `title_seed` et un brief générique — la génération n'est jamais bloquante.
- `completeMissionsLinkedTo(entityLink)` : appelée par les hooks LOT16/Content Factory/habitudes ; passe en `completed`, `verified = true`, `awardXp`, `affinity +1`.
- Complétion par capture : A5. Complétion manuelle (mission sans lien ni preuve) : `verified = false`, XP **÷ 2** — commenté dans le code.
- `expireMissions()` : évaluée à chaque lecture de `/missions` et `/today` (pas de cron) ; `active` dépassée → `expired`, +1 Old Self (idempotent via `life_rival_events`), notification sèche dans la voix du donneur. `proposed` non acceptée avant minuit (`clock.ts`) → `declined` silencieusement, aucune pénalité.

**Director** (`lib/lifesium/daily-director.ts`), idempotent par jour (`life_missions.source = director` déjà créées aujourd'hui → ne rien faire), déclenché au premier chargement de `/today` ou `/missions` et par la route cron `GET /api/cron/lifesium-director` (ajoutée à `scripts/scheduler.js`, `0 6 * * *` Asia/Bangkok, protégée par `cronError()` existant) :
1. Lit l'état : `BizTask` en retard et acquisition non traitée, habitudes non loggées, streaks à risque, objectifs hors trajectoire (phase B), pièces en retard, dernière interaction par personnage, `affinity`, niveau, `life_rival_scores`.
2. Choisit 3 à 5 donneurs via `triggers` (JSONB par personnage, évalué par `lib/lifesium/triggers.ts` avec un petit vocabulaire fermé : `no_acquisition_task_done_for_days`, `avg_sleep_7d_below_hours`, `streak_at_risk`, `no_social_mission_for_days`, `pieces_overdue`, `goal_off_track:<metric>`). **Toujours au moins une mission Operator (acquisition)** tant que `BizClient` actifs < objectif `clients_actifs` (phase B ; en phase A, toujours).
3. Pioche 1-2 défis dans `life_challenge_templates` (A3c). The Wildcard : 15 % de chance par jour de proposer un défi inconfort ≥ 4 hors séquence.
4. The Distraction : offre max 2/semaine.
5. Rivaux : `lib/lifesium/rivals.ts` applique les règles (streak cassé, mission expirée, journée sans capture…) avec `life_rival_events` pour l'idempotence, et émet au plus un `rival_taunt` par rival et par jour.
6. Génère le `morning_brief` (A7).

### A5. Capture — la photo comme preuve universelle

Bouton **Capture** toujours visible (flottant en bas à droite sur mobile, dans la sidebar sur desktop) :
1. `<input type="file" accept="image/*" capture="environment">` → upload via `app/api/upload/sign/route.ts` (Cloudinary, pattern existant) → `POST /api/lifesium/captures` → INSERT `life_captures` (`taken_at` = horloge serveur).
2. **Vision** : étendre `callLlm` avec `input.images?: { url: string }[]` — dans `lib/llm/call.ts` et les drivers Anthropic/OpenAI, construire le bloc image du message utilisateur selon le format de chaque provider, sans changer le comportement des appels texte. Agent `lifesium-vision`, prompt `prompts/lifesium/vision.md`, sortie JSON stricte `{ kind, confidence, extracted, suggestions }` : `kind` ∈ enum de `life_captures.kind` ; `extracted` selon le kind (meal → calories/protéines estimées ; scale → poids et % lus ; cardio/sleep → valeurs lues ; receipt → montant, commerçant, catégorie) ; `suggestions` = liste de `{ type: habit|mission|body_metric|expense, id?, payload }` parmi les habitudes/missions **du jour** uniquement.
3. Écran de confirmation : l'app affiche ce que la photo peut valider (ex. "Validates: Nutrition habit · Adds measurement: 82.4 kg · Adds expense: €14.90 Restaurant"). Gabriel confirme ou décoche ; **il ne peut rien ajouter que la vision n'a pas proposé avec `confidence ≥ 0.6`** (en dessous : capture enregistrée, rien validé, message clair "Not clear enough to validate anything").
4. `POST /api/lifesium/captures/[id]/apply` crée les validations confirmées (`life_habit_logs`, missions `completed`, `life_body_metrics`, `life_expenses` — phase B) avec `capture_id`, remplit `used_for`, puis `awardXp` `verified: true`.

Anti-triche : une capture ne valide qu'**une** habitude par catégorie et par jour ; une capture de plus de **2 h** (`CAPTURE_APPLY_WINDOW_HOURS`, constante) ne peut plus créer de nouvelle validation ; une capture déjà appliquée ne se ré-applique pas (`used_for` non vide → 409). La vision reçoit la date/heure serveur et doit signaler `confidence` basse si la photo montre une date incohérente.

### A6. Badges et streaks

- `computeStreak(habitId)` (`lib/lifesium/streaks.ts`) : fonction pure sur `life_habit_logs` ordonnés par `day`, jours consécutifs jusqu'à `today()` ; un jour manqué = 0 ; applique le **recovery day** du perk Healer si débloqué (une fois par mois, uniquement sur les catégories `health`). Aucun compteur stocké modifiable.
- `lib/lifesium/badge-rules.ts` : règles codées en dur, vérifiées après chaque événement pertinent, jamais réattribuées. Lot initial : streaks 7/14/30/90 par catégorie, premier client `actif`, premier paiement `paye`, niveaux 5/10/20/50, 5 missions Operator vérifiées, affinité 15 avec un compagnon, 10 captures appliquées, premier objectif atteint (phase B), premier défi inconfort 5 complété.

### A7. Pages de la phase A

`components/factory-shell.tsx` : section **LIFE** entre `BUSINESS OS` et `CONTENT FACTORY` ; marque `LIFESIUM` (§0). Liens : Character `/character`, Cast `/cast`, Missions `/missions`, Habits `/habits`, Captures `/captures` (+ Body, Finance, Properties en phases B/C).

- **`/character`** — portrait, codename, rank, level, barre d'XP, points par `domain` (somme du ledger), streaks actifs, badges, bloc Rivals, planque (phase C).
- **`/cast`** et **`/settings/cast`** — cf. A3.
- **`/missions`** — `proposed` et `active` groupées par donneur (portrait, nom, brief) ; Accept / Decline ; état de preuve ; historique repliable. Composant `MissionTitleCard` : titre en typographie display condensée, grand, nom du donneur en petit ; apparition courte à l'acceptation et à la complétion — **seul** endroit avec une typographie display ; `prefers-reduced-motion` respecté.
- **`/habits`** — CRUD (soft `active = false`), état du jour, streak, bouton **Log today** qui passe par Capture si `proof = photo`. Habitudes **seedées par défaut** (`migration/seed-lifesium-habits.js`, désactivables) : Gym session (photo, `lav`), Cardio (photo, `goggins`), Clean meal (photo, `lav`), Sleep before 23:00 (photo écran, `healer`), Daylight 20 min (photo, `healer`), Breathwork (note, `healer`), Acquisition block 60 min (linked_task, `operator`), Read 30 min (photo, `librarian`).
- **`/captures`** — galerie chronologique avec ce que chaque capture a validé.
- **`/today`** (LOT16, étendu) — en haut, **The Call** : missions proposées ce matin (portrait + titre) ; bouton Capture ; streaks à risque ; brief du matin.
- **Notifications** — inspecter `app-chrome.tsx` / `factory-shell.tsx` pour placer une cloche dans le topbar existant (`.topbar .top-actions`) ; panneau non-lues d'abord, marquage lu. `morning_brief` : généré par le director (texte via `lifesium-director`, voix de Jocko par défaut) : XP d'hier, streaks à risque, missions du jour, alertes business non résolues, score des rivaux.

**Checkpoint A** : build + boundary verts, commit `feat(lifesium): phase A — XP engine, cast, missions, capture, habits`.

---

## PHASE B — Corps, argent, objectifs

### B1. Tables
- **`life_body_metrics`** — `id`, `day` (DATE, unique), `weight_kg` (numeric 5,2) nullable, `body_fat_pct` (numeric 4,1) nullable, `capture_id` nullable, `verified` (bool), `created_at`.
- **`life_bank_accounts`** — `id`, `label`, `provider` (`manual|gocardless`), `external_id` nullable, `currency`, `active`.
- **`life_bank_snapshots`** — `id`, `account_id`, `day` (DATE), `balance_cents`, `source` (`manual|sync`), `capture_id` nullable, `verified`, `created_at`, `UNIQUE(account_id, day)`.
- **`life_expenses`** — `id`, `amount_cents`, `category`, `day` (DATE), `description`, `capture_id` nullable, `source` (`capture|manual|sync`), `impulsive` (bool, défaut false — posé par règle : catégorie loisir/restauration > seuil `IMPULSIVE_THRESHOLD_CENTS`), `created_at`.
- **`life_budget_rules`** — `id`, `category` (unique), `monthly_cap_cents`, `active`.
- **`life_goals`** — `id`, `metric` (`weight_kg|body_fat_pct|total_balance_cents|active_clients|mrr_cents|streak_days`), `target` (numeric), `direction` (`below|above`), `deadline` (DATE), `cast_key`, `status` (`active|reached|missed`), `created_at`, `reached_at` nullable.

### B2. Banque — adaptateur, pas de dépendance fournisseur
`lib/lifesium/bank/provider.ts` : `interface BankProvider { listAccounts(); getBalance(accountId); getTransactions(accountId, since) }`.
- `ManualProvider` : solde saisi + capture de l'écran bancaire → `verified: true` ; sans capture → `verified: false`.
- `GoCardlessProvider` (Bank Account Data, PSD2, gratuit, banques françaises) derrière `GOCARDLESS_SECRET_ID` / `GOCARDLESS_SECRET_KEY`. **Absentes → état "Not connected" dans `/finance`, rien ne casse** (règle du repo). Aucun credential bancaire en base, seulement l'id de requisition. Consentement lancé depuis `/finance` (redirection banque), retour → comptes listés, snapshots + transactions importés (`life_expenses.source = sync`, catégorisation par règles puis `callLlm` économique pour le reste).

### B3. Objectifs et trajectoire
`lib/lifesium/goals.ts` : valeur courante par métrique (dernier `life_body_metrics`, somme des derniers snapshots par compte, `BizClient` actifs, MRR, streak max), trajectoire linéaire vers `deadline`, statut `ahead|on_track|behind`. Le director lit `goal_off_track:<metric>` → mission du personnage responsable (Lav/Trainer corps, Naval/Investor argent, Operator clients, Healer sommeil). Objectif atteint → `awardXp` (`source_type: goal`), badge, notification ; `status = reached`.

### B4. Pages
- **`/body`** — courbes poids / masse grasse (Recharts, helpers chart LOT16), objectifs et trajectoire, saisie via Capture (balance) ou manuelle non vérifiée, défis du moment (Lav/Goggins/Healer).
- **`/finance`** — comptes et soldes, courbe du solde total, dépenses du mois vs plafonds, objectifs d'épargne, état GoCardless, bonus `money_milestone` en fin de mois sous plafond (calcul à la lecture, idempotent par mois via `life_xp_events (source_type: goal, source_id: budget:<category>:<YYYY-MM>)`).

**Checkpoint B** : commit `feat(lifesium): phase B — body, bank, goals`.

---

## PHASE C — Planques (properties)

- **`life_properties`** — `id`, `key`, `name` (Studio · Apartment · Loft · House · Villa · Penthouse — noms à nous), `order`, `requirements` (JSONB documentaire : `{ min_level, min_total_balance_cents?, min_mrr_cents? }` — la logique est dans `lib/lifesium/properties.ts`), `image_url` nullable (générée une fois, même style que les portraits), `perks` (JSONB léger, ex. `{ money_xp_bonus_pct: 5 }`).
- Déblocage = **niveau et seuil réel** (solde ou MRR), jamais l'XP seule, pour que la planque reflète la vraie vie. `checkProperties()` appelé par `awardXp` et après chaque snapshot bancaire / paiement → `life_character.property_id`, `property_unlocked`, title card.
- **`/properties`** — progression ; **`/character`** met la planque en vedette avec la suivante et ses conditions.

**Checkpoint C** : commit `feat(lifesium): phase C — properties`.

---

## PHASE D — Téléphone, push, playlists

### D1. PWA
`app/manifest.ts` (name Lifesium, `display: standalone`, `theme_color: #000000`, icônes dans `public/icons/`), `public/sw.js` enregistré depuis `app/layout.tsx` (hors `/login`). Vérifier l'installation iPhone (Safari → Add to Home Screen) : la Capture ouvre l'appareil photo natif via l'input file.

### D2. Web Push
Dépendance `web-push`, env `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`. `POST /api/lifesium/push/subscribe` → `life_push_subscriptions`. `lib/lifesium/push.ts` → `sendPush(kind, payload)` appelé partout où une `Notification` est créée pour `cast_call`, `mission_expiring`, `streak_risk`, `level_up`, `property_unlocked`, `morning_brief`, `rival_taunt`. Abonnement expiré → supprimé ; un échec de push ne casse jamais l'action d'origine. Le `morning_brief` est poussé par la route cron `lifesium-director` (A4) ; heure configurable dans `/settings` (`wake_time`, défaut 06:00 `LIFESIUM_TZ`) — le scheduler reste à `0 6 * * *` et la route vérifie l'heure configurée avant d'envoyer. Respecte `autonomy_enabled` via `cronError()`.

### D3. Playlists
`playlist_url` par personnage (et par type de mission dans `/settings`) : **lien profond** Spotify (`https://open.spotify.com/playlist/…`), zéro OAuth. "Play Goggins' playlist" à l'acceptation d'une mission ou sur `/body` ; ouvre Spotify sur l'appareil. OAuth Spotify / contrôle in-app : hors scope.

**Checkpoint D** : commit `feat(lifesium): phase D — PWA, push, playlists`.

---

## Vérification (à chaque checkpoint ; intégralement à la fin)

1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts.
2. Anti-triche : grep des routes `app/api/lifesium/**` — aucune ne lit `xp`, `points`, `verified`, `day`, `taken_at` depuis `request.json()` ; aucune route UPDATE/DELETE sur `life_xp_events` ; le trigger Postgres refuse un `UPDATE life_xp_events` manuel (tester une fois via `migration/_db.js`).
3. DA : fond `#000000`, accent `#cfe6ff` effectif (inspecter `getComputedStyle(document.documentElement).getPropertyValue('--accent')` dans le navigateur, pas seulement le CSS), aucune typographie display hors `MissionTitleCard`, UI en anglais.
4. Parcours A : 8 companions + 12 operators + 8 world + 3 rivals seedés ; 5 briefs générés pour Operator/Goggins/Naval → aucun ne se présente comme la personne ; portraits générés une fois (compter les appels Higgsfield). Accepter une mission Operator liée à une `BizTask` → la passer `fait` → mission `completed`, XP créditée une seule fois (re-PATCH `fait` → pas de double crédit), affinité +1, title card. Laisser une mission `active` expirer → Old Self +1 (une fois), `rival_taunt`. "Pass" sur une Distraction → points discipline. Capture d'un repas → suggestion Clean meal → apply → log créé, streak 1 ; re-apply → 409 ; même catégorie le même jour avec une autre capture → refus ; capture `confidence < 0.6` → rien validé, message clair ; capture de 3 h → refus d'application.
5. Parcours B : objectif poids + 2 mesures hors trajectoire → le lendemain (horloge de test via `LIFESIUM_TZ` et date mockée) Lav propose une mission. Snapshot manuel avec capture → `verified`. GoCardless sans env → "Not connected", rien ne casse. Mois sous plafond → `money_milestone` une seule fois.
6. Parcours C : niveau + seuil atteints → planque suivante débloquée une fois, notification, `/character`.
7. Parcours D : PWA installée sur iPhone, abonnement push, `level_up` → notification sur téléphone et ordi ; lien playlist ouvre Spotify ; brief du matin reçu à l'heure configurée.
8. Coût : `agent_runs` montre vision / mission-writer / director sous leurs `agentName` avec le budget mensuel du provider ; aucun appel LLM ni Higgsfield déclenché par un simple rendu de page.
9. `git status` avant commit : pas de `.env*`, pas de clés VAPID/GoCardless/GitHub, pas de dossiers `.next-*`.

## Hors scope (ne pas construire dans ce LOT)

- OAuth Spotify et contrôle de lecture in-app.
- Pont WhatsApp / fenêtre de chat reprenant les vrais messages ; roster amis/famille avec portraits IA de personnes réelles — chantier séparé (choix du pont, usage strictement interne, jamais d'envoi automatisé au nom de Gabriel).
- Bureau virtuel 2D/3D pendant le travail — cadrage à part.
- Suivi du temps d'écran — agent local macOS séparé.
- Sync bancaire autre que GoCardless ; tout autre "streak freeze" que le recovery day gagné via Healer.
- Moteur de règles déclaratif pour badges / planques / triggers (vocabulaire fermé en code uniquement).
- Déploiement Render — local jusqu'à validation de Gabriel.
