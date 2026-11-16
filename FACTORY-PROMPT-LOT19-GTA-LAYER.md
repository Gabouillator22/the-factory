# LOT 19 — GTA layer : les moments, le HUD, le téléphone, la carte, le son

## 0. Prérequis et règle de base

- LOT17 phase A commitée (XP engine, cast, missions, captures, habitudes). LOT18 commité (shell Skynet, `GlassCard`, `KPIBar`, `SectionHeader`, `ChartTooltip`, Geist). Si l'un des deux manque : ne rien construire, le noter dans `DECISIONS.md`, s'arrêter.
- Règles repo inchangées : UI en anglais, migrations via `migration/_db.js` + schéma Prisma à la main + `npx prisma generate`, zéro `nerve_*`, `npm run db:check-boundary` avant/après, `callLlm` seul point d'entrée LLM, Higgsfield uniquement via `lib/higgsfield/cli.ts` et jamais au rendu.
- **Le chrome reste Skynet.** Rien de ce LOT ne touche `globals.css` hors le fichier dédié `app/gta-layer.css` (importé après `black-theme.css`). Le "GTA" vit dans : des overlays plein écran courts, un HUD discret, un écran téléphone sur mobile, une carte, des images générées une fois, quatre sons. Pas de néon, pas d'animation sur les cartes, une seule typo display.
- Tout est **coupable** depuis `/settings` : `gta_overlays`, `gta_sounds`, `gta_hud`, `gta_loading_splash` (booléens, défaut `true`). `prefers-reduced-motion` désactive les animations, jamais le contenu.
- Livraison en 3 phases, commit après chaque phase, `npx tsc --noEmit && npm run build && npm run db:check-boundary` verts à chaque fois.

---

## PHASE A — Les moments et le HUD

### A1. Typo display et fichier CSS dédié

- Une seule police display, chargée dans `app/layout.tsx` via `next/font/local` depuis `public/fonts/` : une condensée bold libre de droits à l'esprit Pricedown (ex. **Anton** ou **Bebas Neue** via `next/font/google` si on ne veut pas de fichier local). Exposée en `--font-display`. **Interdite** hors des composants de ce LOT (`grep -rn "font-display" app components` ne doit matcher que `components/gta/**`).
- `app/gta-layer.css` : classes `.gta-overlay` (fixed inset-0, z-index 60, fond `rgba(0,0,0,.92)`, grain subtil via `::after` noise SVG inline 6 % d'opacité), `.gta-title` (display, 96 px desktop / 48 px mobile, letter-spacing -.02em, blanc, ombre portée `0 4px 40px rgba(0,0,0,.8)`), `.gta-kicker` (Geist mono 11 px, uppercase, `--text-secondary`), `.gta-ticker` (tabular-nums, `--success` pour le cash, `--accent` pour l'XP), `.gta-hud`, `.gta-phone`. Palette : noir, blanc, `--accent`, `--success`, `--danger`. **Aucune autre couleur** dans ce fichier.

### A2. Overlays — un seul composant, quatre scènes

`components/gta/overlay-stage.tsx` : un `OverlayStage` monté une fois dans `components/factory-shell.tsx`, piloté par un store zustand `lib/gta/overlay-store.ts` (`enqueue(scene)`, file FIFO, une scène à la fois, jamais deux empilées). Scènes :

| scene | déclencheur | contenu | durée |
|---|---|---|---|
| `mission_start` | Accept sur `/missions` ou depuis l'appel | kicker = nom du donneur, titre = `mission.title` en `.gta-title`, sous-titre = première phrase du brief ; fondu noir in 300 ms, hold 1,4 s, out 400 ms | 2,1 s |
| `mission_passed` | mission → `completed` (retour de `POST /api/lifesium/captures/[id]/apply` ou hook LOT16/Content Factory via SWR `mutate`) | "MISSION PASSED" en `.gta-title`, sous la ligne : `+{xp} XP` qui tick de 0 à la valeur en 800 ms, `+{points}` points, portrait du donneur 64 px ; si `verified = false` : kicker "Partial proof — reduced reward" | 2,6 s |
| `mission_failed` | mission → `expired` ou `failed` constatée au chargement | "MISSION FAILED" en `--danger`, phrase du donneur, kicker "Old Self +1" | 2 s |
| `level_up` / `property_unlocked` / `badge_unlocked` | notification `level_up`, `property_unlocked`, `badge_unlocked` non lue détectée par le poll notifications existant | image wide (splash de rang ou planque, cf. B3) en fond assombri 60 %, titre = nouveau rang / nom de la planque / nom du badge, kicker = "Rank {level}" ou condition remplie | 3 s |

Règles : clic ou Échap ferme ; l'overlay ne bloque jamais une mutation (il s'affiche **après** la réponse serveur) ; une notification qui a déjà déclenché un overlay est marquée lue (`PATCH /api/notifications/[id]` existant ou équivalent) pour ne jamais rejouer ; `gta_overlays = false` → rien ne s'affiche, les notifications restent dans la cloche.

Remplacer `MissionTitleCard` (LOT17) par la scène `mission_start` ; supprimer l'ancien composant.

### A3. L'appel — `IncomingCall`

`components/gta/incoming-call.tsx`, monté dans le shell. Quand une notification `cast_call` non lue existe (poll existant, 30 s) : carte 320 px en bas à droite (`.glass`, pas d'overlay plein écran), portrait du donneur, nom, "Incoming call", vibration CSS 3 cycles, son `ring` (A5) en boucle 12 s max. Boutons **Answer** → ouvre `/missions?focus=<missionId>` et déclenche `mission_start` si Accept, **Decline** → `declined` via `PATCH /api/lifesium/missions/[id]` existant, aucune pénalité. Sur mobile, l'appel prend tout l'écran du téléphone (B1). Une seule carte d'appel à la fois ; les autres attendent.

### A4. Le HUD

`components/gta/hud.tsx`, fixed bas-droit desktop (au-dessus du bouton Capture), barre du bas sur mobile. Source : `GET /api/lifesium/hud` (nouvelle route, lecture seule, SWR 30 s) qui renvoie `{ cash_cents, cash_delta_24h_cents, xp, level, rank_title, xp_to_next, streak_today: { done, total }, heat }`.
- **Cash** : solde total des derniers `life_bank_snapshots` par compte (phase B LOT17 ; si aucune table/aucun compte → afficher "—" sans erreur). Tick animé (`requestAnimationFrame`, 600 ms) quand la valeur change, vert si hausse, `--danger` si baisse.
- **XP / rank** : barre fine sur `--accent`, "Lv 7 · Operator".
- **Streak du jour** : `3/5` habitudes loggées aujourd'hui.
- **Heat** (le "wanted level") : 0 à 5 étoiles = somme des points rivaux des 7 derniers jours sur `life_rival_events` par paliers `[0, 3, 7, 12, 20, 30]`. Étoiles pleines en blanc, vides en `--text-muted`. Tooltip : "Rivals scored {n} points this week. Complete missions to cool down."
- `gta_hud = false` → non monté.

### A5. Sons

`public/sounds/` : `ring.mp3`, `mission_passed.mp3`, `mission_failed.mp3`, `cash.mp3` — fichiers libres de droits (CC0, ex. freesound.org, mentionner la source dans `public/sounds/CREDITS.md`), < 150 ko chacun, **jamais** de son extrait de GTA. `lib/gta/sound.ts` → `play(kind)` : `new Audio()` mis en cache, volume 0,5, ne joue qu'après une première interaction utilisateur (politique autoplay), silencieux si `gta_sounds = false`.

**Checkpoint A** : commit `feat(gta): overlays, incoming call, HUD, sounds`.

---

## PHASE B — Le téléphone, les stats, les images

### B1. Le téléphone (mobile uniquement)

En dessous de 768 px, `/today` rend `components/gta/phone-home.tsx` : écran "téléphone" plein écran dans le chrome Skynet (fond noir, statut bar = heure `clock.ts` + HUD compact), **grille d'apps 3×3** en `.glass` : Missions, Cast, Capture, Habits, Body, Bank, Map, Radio, News. Badge rouge sur Missions = `proposed` du jour, sur Cast = `cast_nudge` non lus. Sous la grille : **Messages** = les 5 derniers briefs (`life_missions.brief` + `morning_brief`) rendus comme une conversation SMS, portrait à gauche, bulles `.glass`, nom du personnage en `.label`. Desktop : rien ne change, `/today` reste le cockpit LOT16/LOT17.

### B2. Stats de personnage

`lib/gta/stats.ts` → `computeStats()` : six barres 0-100 dérivées du ledger `life_xp_events` sur 90 jours glissants, normalisées par un plafond fixe documenté (`STAT_CAP_XP = 2000`) :
- **Strength** = domaine `gym` · **Stamina** = `health` + défis `cardio` · **Discipline** = `discipline` · **Charisma** = `social` · **Hustle** = `business` + `money` · **Craft** = `content` + `systems` + `learning`.
`/character` affiche les six barres (composant `components/gta/stat-bars.tsx`, barre fine, label Geist, valeur tabular) sous le portrait, avec le delta 7 jours. Aucune table : calcul à la lecture, mis en cache 5 min par `unstable_cache` ou équivalent déjà utilisé dans le repo.

### B3. Images générées une fois

Script `scripts/gta-art.ts` (même mécanique que `scripts/lifesium-portraits.ts`, via `lib/higgsfield/cli.ts`), prompts dans `prompts/lifesium/art/` :
- **Splash par rang** (7 images, une par palier de `lib/lifesium/ranks.ts`) : format 16:9, le personnage de Gabriel (référence = portrait existant via `imagePaths`) dans une scène qui monte avec le rang (studio → toit → villa → jet privé…), ciel tropical fin de journée, grain filmique, **aucun texte dans l'image**. Stockées Cloudinary, URLs dans `life_character.meta` (nouvelle colonne JSONB, migration `migration/add-gta-layer.js`) sous `splash_urls[level]`.
- **Planques** : si LOT17 phase C est livrée, une image 16:9 par `life_properties` (colonne `image_url` existante).
- **Splash de chargement** : entre deux navigations de plus de 400 ms (`useTransition` + `PageTransition` existant), afficher 600 ms max le splash du rang courant assombri 70 % avec un conseil du cast en bas (`.gta-kicker`, 20 phrases en dur dans `lib/gta/loading-tips.ts`). `gta_loading_splash = false` → désactivé.
- **Galerie captures** : filtre CSS `contrast(1.05) saturate(.85) sepia(.08)` + grain `::after` sur `/captures`, jamais sur l'image stockée.

### B4. Radio

`/radio` et app "Radio" du téléphone : liste de **stations** = `life_cast.playlist_url` non nuls + stations de `/settings` par type de mission. Écran façon autoradio : nom de station en `.gta-title` 40 px, portrait du personnage DJ, bouton **Tune in** = lien profond Spotify (LOT17 D3), flèches ← → pour changer de station (état local). À l'acceptation d'une mission, le toast propose "Tune in to {giver} FM". Aucun OAuth.

**Checkpoint B** : commit `feat(gta): phone home, stat bars, rank splashes, radio`.

---

## PHASE C — La carte et le bulletin

### C1. Carte

- Dépendance `maplibre-gl` (pas Mapbox, pas de clé), style raster sombre libre (ex. CARTO dark matter, attribution affichée) ou tuiles vectorielles OpenFreeMap. Centre = `settings.home_location` (lat/lng saisis dans `/settings`, défaut Bangkok).
- Migration `migration/add-gta-layer.js` (même script que B3) : `life_captures.lat` / `lng` (numeric, nullables, lus de l'EXIF côté serveur à l'upload si présent, sinon null) ; `life_missions.location` (JSONB nullable `{ lat, lng, label }`, posé par le director pour les défis `talk_stranger`, `approach`, `sun_20`, `no_phone_walk`, `run_5k` à partir de lieux enregistrés dans `/settings` : gym, café, parc, plage).
- `/map` : page plein cadre dans le shell, carte noire, **blips** en `--accent` (missions actives), `--success` (captures des 7 derniers jours), blanc (lieux enregistrés), `--danger` (mission qui expire sous 3 h). Clic sur un blip → panneau `.glass` latéral avec la mission ou la capture. Aucune couleur hors tokens, aucun marqueur 3D.
- App "Map" du téléphone → `/map`.

### C2. Bulletin hebdo — "The Weekly"

- Route cron `GET /api/cron/lifesium-weekly` (ajoutée à `scripts/scheduler.js`, `0 8 * * 0` `LIFESIUM_TZ`, protégée par `cronError()`), idempotente par semaine ISO. Lit : XP par domaine sur 7 jours, missions passed/failed, streaks, clients passés `actif`, paiements `paye`, pièces `posted`, scores rivaux, heat max.
- Génère via `callLlm` (agent `lifesium-director`, prompt `prompts/lifesium/weekly.md`) un bulletin façon journal télé satirique **sur la vie de Gabriel uniquement** (jamais de vraies actualités, jamais de personne réelle citée) : 1 gros titre, 4 brèves, 1 "citation" d'un personnage du cast, 1 "plainte" d'un rival. JSON strict, stocké dans `Notification` (`kind: weekly_bulletin`, `payload` = le JSON), push `morning_brief`-style (LOT17 D2).
- `/news` : les bulletins en colonnes journal (Geist, titres en `.gta-title` 32 px, pas de serif), le dernier en tête ; app "News" du téléphone.

**Checkpoint C** : commit `feat(gta): map, weekly bulletin`.

---

## Vérification

1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts à chaque checkpoint.
2. `grep -rn "font-display" app components` → uniquement `components/gta/**` et `app/gta-layer.css`. `grep -rn "#ff\|#f0\|#e0" app/gta-layer.css` → 0 (tokens seulement).
3. Accepter une mission → `mission_start` plein écran 2 s, son si activé, puis `/missions`. Compléter par capture → `mission_passed` avec tick XP, une seule fois (recharger la page → pas de rejeu). Laisser expirer → `mission_failed` une fois.
4. `cast_call` non lu → carte d'appel, ring ≤ 12 s, Answer ouvre la mission, Decline la passe `declined` sans overlay.
5. HUD : changer un snapshot bancaire → le cash tick ; 4 événements rivaux dans la semaine → 2 étoiles ; `gta_hud = false` → disparu.
6. Mobile 390 px : `/today` = téléphone, grille 3×3, messages, appel plein écran ; desktop inchangé.
7. `/character` : six barres cohérentes avec le ledger (vérifier Hustle après une `BizTask` `fait`).
8. `scripts/gta-art.ts` : 7 splashes générés une fois, re-run → 0 appel Higgsfield. Loading splash ≤ 600 ms, désactivable.
9. `/map` : blips des missions actives et captures, panneau au clic, pas de clé API dans le code. `/news` : un bulletin après exécution manuelle de la route cron, deuxième exécution → pas de doublon.
10. `prefers-reduced-motion` : overlays sans fondu ni tick, contenu identique. Tous les réglages `gta_*` respectés.
11. `git status` : pas de `.env*`, `.next-*`, et `public/sounds/CREDITS.md` présent.

## Hors scope
Sons ou polices extraits de GTA, mini-jeux, monde 3D/bureau virtuel, voix TTS des personnages, vraie actualité dans le bulletin, OAuth Spotify, chat WhatsApp.
