# LOT 21 — L'interface GTA : live board, carte de Phuket, radio, cast vivant

## 0. Ce que ce LOT change — et ce qu'il remplace

Gabriel veut **jouer à GTA dans la vraie vie**. La web app, sa sidebar et son noir Skynet + bordures GTA (LOT20) restent : on ne refait pas la navigation, on rend le contenu vivant. Ce LOT ajoute à la couche LIFE : un **live board** façon HUD, une **carte de Phuket** dans l'esprit de la map de GTA V (blips, légende, zoom) sur Google Maps, une **radio** qui joue vraiment (Spotify embed), de la **météo** réelle, des **graphes vivants**, des **personnages qui se parlent** et qui t'écrivent, des pop-ups, le calendrier intégré, des sons d'ambiance, plus de couleur et plus de gamification.

**Supersède** : LOT19 B4 (radio) et C1 (carte) ; LOT20 C (`/today`), D (calendrier) et E2 (carte/news). Tout le reste de LOT17/19/20 reste valable. Les overlays (`OverlayStage`), le HUD, l'appel entrant, les tuiles `public/cast/`, les règles anti-triche et le moteur XP sont **réutilisés, pas réécrits**.

**Prérequis** : LOT20 commité (`316ea41` ou plus récent), build/boundary verts. Règles repo inchangées (migrations via `migration/_db.js`, zéro `nerve_*`, `callLlm`, Higgsfield uniquement via `lib/higgsfield/cli.ts`, UI en anglais, pas de secrets en dur — toutes les clés en env et **rien ne casse sans clé**).

**Références visuelles** (Codex ne voit pas les images : les descriptions ci-dessous font foi) :
- Map GTA V : carte "papier" claire — terre beige-gris, eau bleu clair, routes blanches avec bord gris, parcs vert pâle, noms de quartiers en capitales grises ; blips = petits disques colorés avec un glyphe blanc ou une lettre (missions en jaune/orange avec initiale, boutiques en icônes, planques en maison, joueur = flèche blanche) ; **légende** à gauche (liste filtrable avec icônes) ; zoom/pan libre ; "Set waypoint" pose une ligne violette.
- HUD GTA : radar rectangulaire arrondi en bas à gauche, cash en vert en haut à droite qui "tick", étoiles de wanted, notifications en haut à gauche avec portrait + texte, téléphone en bas à droite.
- GTA 6 / Vice City : lumière rose-orange, palmiers, néons, téléphone comme hub de missions, feed social, HUD épuré qui s'efface. Nos planches de personnages (`design-reference/roster/`) donnent la direction : ciel violet-rose, condensé italique blanc.

---

## 1. Palette de jeu — enfin de la couleur, au bon endroit

Le fond reste noir Skynet et les panneaux de données restent `.glass`. Mais la couche jeu a **sa palette** dans `app/gta-layer.css` (seul fichier autorisé à la définir) :

```
--g-cash:#8fd14f   --g-mission:#f5c242   --g-side:#4fa3ff   --g-challenge:#b36bff
--g-vice-pink:#ff4fa3  --g-vice-cyan:#35d6e0  --g-vice-orange:#ff8a3d  --g-heat:#ff3b3b
--g-police-blue:#2f6bff  --g-paper:#d9d4c7  --g-water:#8fbfe6  --g-road:#ffffff
```

Règles : couleur sur noir, **jamais** de panneau entier coloré ; dégradés rose→orange→cyan autorisés sur **les bordures, barres, glyphes, titres de mission, blips, graphes, halos** ; le texte courant reste blanc/gris. Chaque couleur a un rôle fixe (cash vert, missions principales jaune, side quests bleu, défis violet, heat rouge, radio/nuit cyan-rose). Tailwind : exposer les `--g-*` dans `tailwind.config.ts` (`g.cash`, `g.mission`…).

---

## 2. Navigation : on garde la web app, on allège

**Règle du 17/11 : ça reste une web app.** La sidebar à gauche avec les apps reste. Le noir Skynet + les bordures/dégradés GTA de LOT20 étaient bien. Pas de pause menu plein écran, pas de dock qui remplace tout. On nettoie :

### 2.1 Sidebar (`components/factory-shell.tsx`)
- **Un clic = une page.** Un groupe avec un seul lien est rendu comme un `Link` direct (plus de "Today → Today"). Les groupes à plusieurs liens (Content Factory) gardent l'accordéon, mais le clic sur l'en-tête ouvre **et** navigue vers le premier lien.
- **Moins d'entrées** : trois sections, 12 entrées visibles au total.

| Section | Entrées | Pages absorbées en sous-onglets internes |
|---|---|---|
| **LIFE** | Live (`/today`) · Map · Missions · Cast · Character | Missions absorbe `/habits` et `/captures` en onglets ; Character absorbe `/body`, `/finance`, `/properties` ; Cast absorbe `/news` et le chatter |
| **BUSINESS** | Clients · Tasks · Projects · Revenue · Calendar · Alerts | — |
| **CONTENT** | Studio · Production · Automation · Settings (accordéon existant) | inchangé |

- Icônes `lucide` avec micro-animation au survol, badge compteur (missions proposées, alertes, messages non lus), actif = bordure gauche en dégradé GTA (`--g-vice-pink` → `--g-vice-cyan`), le reste comme LOT20.
- Header inchangé (⌘K, Capture, cloche) + heure et météo (§3.2) à droite.
- Mobile : la sidebar off-canvas existante, plus une barre du bas 4 icônes (Live · Map · Missions · Phone).

### 2.2 Pas de pause menu
Esc ferme seulement ce qui est ouvert (téléphone, sheet, overlay). Le "GTA" vit dans le contenu des pages, le HUD, le téléphone, la carte, les sons et les moments — pas dans une refonte de la navigation.

---

## 3. LIVE board (`/today`) — le HUD, tout l'écran

Grille 12 colonnes, données via SWR (30 s), **tout bouge** : chiffres qui tick, graphes animés à l'arrivée des données, blips qui pulsent. `prefers-reduced-motion` coupe les animations, jamais l'info.

### 3.1 Coins (comme un HUD)
- **Haut gauche — Notifications GTA** (`components/gta/notification-stack.tsx`) : pile de 3 max, chaque carte = visage rond `-face.jpg` 40 px + nom en condensé + texte, slide-in 250 ms, 6 s, son `tick`. Sources : `Notification` non lues (poll existant) + chatter (§6) + événements temps réel (mission passed, bounty, rival). Clic → ouvre la cible.
- **Haut droite — Cash · Clock · Weather** : cash en `--g-cash` 28 px tabular qui tick (`life_bank_snapshots`), heure `LIFESIUM_TZ`, météo **réelle** (§3.2).
- **Bas gauche — rien.** Pas de radar/minimap (décision du 17/11). La carte vit dans `/map` et dans le téléphone.
- **Bas droite — Phone** : le HUD existant (cash/XP/streak/heat) gagne l'icône d'un **téléphone** (§7) : icône qui vibre quand un message arrive, ouvre l'écran messages/radio/map.

### 3.2 Météo
`GET /api/lifesium/weather` → Open-Meteo (gratuit, sans clé) `current_weather` + `daily` pour `home_location` (défaut Phuket `7.8804, 98.3923`), cache serveur 15 min. Widget : icône SVG **animée** (soleil qui tourne lentement, nuages qui dérivent, pluie qui tombe, éclair qui flashe), température, "Phuket · 31° · Clear". La météo pilote : le fond du live board (halo rose-orange par beau temps, bleu-gris sous la pluie, nuit = violet profond après 19:00), le son d'ambiance (§4.3), et le director (pluie → défis intérieurs ; soleil → `sun_20`, plage).

### 3.3 Centre
1. **The Call** (8 col) : missions proposées du jour, visage du donneur, titre en condensé italique `--g-mission`, brief, Accept/Decline, bouton "Show on map" si lieu. **Bounty du jour** (§8) en encart jaune.
2. **Character** (4 col) : portrait `player.jpg` en bandeau, rang, barre d'XP animée, multiplicateur de streak, heat en étoiles rouges, bouton STATS.
3. **Living graphs** (12 col, 3 cartes) : *XP 30 days* (AreaChart, dégradé `--g-vice-pink`→transparent, point du jour qui pulse) · *Week by domain* (RadarChart, 6 domaines, remplissage cyan .35) · *Cash 90 days* (LineChart `--g-cash`, objectif en pointillés). Recharts dans `.chart-frame` + `ChartTooltip`, `isAnimationActive` à la mise à jour, couleurs uniquement `var(--g-*)`/`var(--chart-*)`.
4. **Today's tasks** (6 col) : 5 `BizTask` les plus urgentes + 8 habitudes du jour, coche animée, XP affichée en `--g-cash` ; une tâche taggée bounty = fond jaune .12.
5. **Week** (6 col) : bande calendrier 7 jours (§9), événements avec couleur par source, missions avec `expires_at`.
6. **The cast is talking** (6 col) : feed chatter (§6), 10 dernières lignes, visages, auto-scroll doux.
7. **Rivals** (6 col) : 3 tuiles, score 7 j vs toi, dernière taunt, barre de pression.
8. **Radio** (4 col, sticky en bas sur mobile) : station en cours, lecteur (§4).

---

## 4. Radio et son

### 4.1 Stations
Table `life_radio_stations` (`id`, `key`, `name`, `dj_cast_key` nullable, `spotify_playlist_id`, `color`, `order`, `active`). Seed : `vice_fm` (défaut, DJ The Muse), `goggins_fm`, `operator_radio`, `lav_lounge`, `healer_waves`, `naval_longwave`, `jocko_0430`, `builder_lab` — `spotify_playlist_id` vides au seed, **Gabriel colle ses playlists dans SETTINGS › Game › Radio** (champ par station, id ou URL Spotify, parsée côté serveur).

### 4.2 Lecteur
`components/gta/radio.tsx` : **roue de stations** façon GTA (cercle de 8 logos, molette/flèches ou clic, nom de la station en condensé au centre, couleur de la station en halo) + lecteur = **Spotify Embed** (`https://open.spotify.com/embed/playlist/<id>?theme=0`, `allow="encrypted-media"`), qui joue dans la page sans OAuth (lecture complète si Gabriel est connecté à Spotify dans le navigateur, extraits sinon). Station sans id → "No playlist yet — add one in Settings". Changer de station = animation de la roue + voix DJ **textuelle** (une ligne du personnage, depuis sa bible, pas de TTS). L'acceptation d'une mission propose la station du donneur (toast, pas automatique).

### 4.3 Ambiance et effets
`lib/gta/sound.ts` étendu : couche **ambiance** en boucle (`public/sounds/ambient/` : `waves.mp3`, `city-night.mp3`, `rain.mp3`, `wind.mp3`, CC0, < 400 ko chacun, `CREDITS.md`), choisie par météo + heure, volume 0,15, **off par défaut** (`gta_ambient`), mixer dans SETTINGS › Game (ambiance / effets / radio). Effets existants + `tick` (notification), `blip` (nouveau blip), `cash`, `bounty`. Aucun son avant la première interaction (autoplay).

---

## 5. MAP — Phuket comme une map de GTA V

### 5.1 Moteur
`@googlemaps/js-api-loader`, clé `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (Maps JavaScript + Places). Un seul loader (`lib/gta/maps.ts`). **Sans clé** : MapLibre + tuiles OpenFreeMap avec un style équivalent, mêmes blips, pas de Places (lieux manuels seulement), bandeau "Google Maps key missing — using fallback map" dans SETTINGS.

### 5.2 Style "GTA paper" (`lib/gta/map-style.ts`)
Style Google JSON : terre `#d9d4c7`, eau `#8fbfe6`, routes blanches bord `#b9b4a7`, autoroutes `#f2e6c0`, parcs `#bcd3a0`, bâtiments off, POI Google **off** (on met les nôtres), labels de quartier en gris `#6f6a5e` capitales, pas de labels de commerces. **Mode nuit** (après 19:00 `LIFESIUM_TZ` ou toggle) : fond `#0d0b1a`, eau `#131a33`, routes `#2a2550` bord `#ff4fa3` à .35, labels `#9d93c7` — le Vice City. Transition fondue 600 ms.

### 5.3 Blips (`components/gta/blip.tsx`)
Marqueurs SVG custom (OverlayView / AdvancedMarker), disque 26 px + bord blanc 2 px + glyphe blanc, halo pulsant pour les actifs :

| type | couleur | glyphe | source |
|---|---|---|---|
| main mission | `--g-mission` | initiale du donneur (H, G, L, J…) | `life_missions` type `main`, `location` non nul |
| side mission / défi | `--g-side` / `--g-challenge` | `?` / `!` | `life_missions` type `side`/`challenge` |
| bounty | `--g-cash` | `$` | §8 |
| home | blanc | `H` | `home_location` |
| gym · coffee · beach · coworking · restaurant · bar · market | cyan / orange / `--g-vice-pink` / bleu / orange / violet / vert | icônes lucide (dumbbell, coffee, umbrella, laptop, utensils, martini, shopping-bag) | `life_places` |
| client | `--g-mission` sombre | briefcase | `BizClient` avec adresse (champ `address` + géocodage Places, nullable) |
| property | blanc / gris verrouillé | house | `life_properties` + `location` |
| capture | point `--g-vice-cyan` 8 px | — | `life_captures` lat/lng 7 jours |
| player | flèche blanche | — | dernière capture géolocalisée ou home |

### 5.4 Lieux (`life_places`)
`id`, `name`, `category` (enum ci-dessus), `lat`, `lng`, `source` (`manual|google`), `google_place_id` nullable, `rating` nullable, `favorite` (bool), `visited_count`, `last_visited_at`, `created_at`. Peuplement : bouton **"Discover around home"** (SETTINGS › Game › Map ou légende) → Places Nearby Search par catégorie dans un rayon configurable (défaut 8 km), 20 résultats max par catégorie, upsert par `google_place_id`, jamais relancé automatiquement (coût). Ajout manuel par clic droit sur la carte ("Add place here"). Une capture géolocalisée à < 120 m d'un lieu incrémente `visited_count` (première visite d'un lieu = +5 points `social`, idempotent via le ledger `source_type: place_visit`).

### 5.5 Interface de la carte
- Plein écran dans l'onglet MAP ; **légende** à gauche façon GTA V (`.glass`, liste des types avec icône + compteur + case à cocher, "Missions only", "Night mode", recherche de lieu), **mission sheet** à droite au clic sur un blip (titre condensé, donneur, brief, XP, boutons Accept / Show route / Mark done si preuve `data`).
- **Set waypoint** : ligne pointillée violette `--g-challenge` de la position joueur au blip (Polyline) + bouton "Open in Google Maps" (deep link directions). Pas de navigation in-app.
- Zoom molette/pinch, double-clic, boutons ± ; recentrer sur home ; mini-compas.
- Missions géolocalisées : le director (LOT17 A4) choisit un `life_places` cohérent (`talk_stranger` → coffee/bar/market ; `sun_20`/`no_phone_walk`/`run_5k` → beach/park ; `cold_outreach_20`/`ship_code` → coworking/home ; `run_5k` → beach) et remplit `life_missions.location`. Les défis "lieu" ne valident qu'avec une capture à < 300 m (EXIF ou géoloc navigateur au moment de la capture, demandée une fois).

---

## 6. Le cast vit : chatter, réactions, messages

### 6.1 Table
`life_cast_chatter` : `id`, `day` (DATE), `thread_key` (regroupe une conversation), `speaker_key`, `to_key` nullable (null = à Gabriel), `line` (≤ 160 caractères), `topic` (`stats|mission|rival|business|body|money|content|banter`), `trigger` nullable (`event:<type>:<id>` pour l'idempotence), `scheduled_at` (TIMESTAMPTZ), `seen_at` nullable, `created_at`.

### 6.2 Génération (`lib/lifesium/chatter.ts`)
- **Director quotidien** (route existante) : 2 à 3 conversations de 3-5 lignes entre personnages **sur la journée réelle de Gabriel** (stats, missions, retards, streaks, météo, rivaux) — ex. Goggins et The Healer qui se disputent sur son sommeil, Hormozi et The Analyst sur le pipeline, The Old Self qui provoque. Prompt `prompts/lifesium/chatter.md` + bibles ; `narrative_language`. Lignes réparties sur la journée (`scheduled_at` entre 07:00 et 22:00) : elles **apparaissent à l'heure** dans le feed et 3-4 d'entre elles en pop-up.
- **Réactions aux événements** (`reactToEvent(type, payload)`) appelée après `awardXp`, expiration de mission, streak cassé, paiement, client churn : 1 ligne du personnage concerné + 1 réponse d'un autre (souvent un rival). Idempotent via `trigger`. **Plafond 20 appels LLM/jour** (`lifesium-chatter`, modèle économique) ; au-delà, lignes depuis un pool de 40 phrases par personnage dans sa bible (`fallback_lines`).
- Jamais de contenu sur une personne réelle autre que Gabriel ; respect, pas de harcèlement — règle dans le prompt.

### 6.3 Affichage
- Feed "The cast is talking" (LIVE), onglet BRIEF › Chatter (par jour, filtrable par personnage).
- **Messages** (téléphone §7) : lignes avec `to_key = null` + briefs de mission + `morning_brief` = fils SMS par personnage, non-lus en badge.
- Pop-ups via la pile de notifications (§3.1) à `scheduled_at`.

---

## 7. Téléphone (`components/gta/phone.tsx`)

Panneau 360×640 ancré bas-droite (desktop) ou plein écran (mobile), ouvert par l'icône téléphone du HUD. Écran d'accueil : heure, météo, fond = splash de rang, **apps** : Messages · Missions · Map · Radio · Camera (= Capture) · Bank · Body · Stats · Contacts (= cast, "Call" = demander une mission à ce personnage → `proposeMission` avec `source: manual`, 1 par personnage et par jour). Messages = §6.3. Le téléphone **vibre** (CSS) et sonne (`tick`) à chaque message ; l'appel entrant (LOT19 A3) s'affiche dedans. Le HUD compact actuel reste et gagne l'icône téléphone.

---

## 8. Plus de gamification

1. **Bounty du jour** : le director marque 1 `BizTask` (priorité acquisition) ou 1 mission en `bounty = true` (colonne bool sur `life_missions` et `BizTask.meta` JSONB) → **XP ×2**, blip `$`, encart jaune dans The Call, notification "Bounty posted". Une par jour, expirée à minuit.
2. **Multiplicateur de streak** : `multiplier = 1 + 0.05 × min(streak_max, 10)` (max ×1.5) appliqué dans `awardXp` aux `habit_log` seulement ; affiché "×1.35" en `--g-cash` sur Character.
3. **Random events** (The Wildcard, 15 %/jour, déjà prévu) deviennent des **pop-ups avec compte à rebours** 15 min ("Drop everything: 20 push-ups, photo. 15:00") — accepté = mission `challenge` window 1 h.
4. **Loot** : à chaque niveau, un déblocage tiré d'une table `life_unlocks` (`level`, `kind` = `station|wallpaper|perk|place_pack|title`, `payload`) — nouvelle station radio, fond d'écran de téléphone (splashes), perk cast, pack de lieux (Places d'une nouvelle catégorie), **titre** affiché sous le codename ("The Closer"). Écran "Unlocked" via `OverlayStage`.
5. **Heat cool-down** : à heat ≥ 3, le director propose une mission "Lay low" (sommeil, breathwork, journée sans dépense) qui retire 3 points de rivaux à la complétion (`life_rival_events` négatif, idempotent). Heat ≥ 5 : overlay rouge/bleu "WANTED" 2 s au login, une fois par jour.
6. **Streak lost** : overlay noir, texte `STREAK LOST` en `--g-heat` condensé, nom de l'habitude, ligne de The Old Self, 2 s — une fois par streak cassé (idempotent via `life_rival_events`).
7. **Vice score** : à 22:00, résumé de la journée (XP, points, missions, cash, heat) en notification + ligne du cast ; score 0-100 par jour dans `life_day_scores` (`day`, `score`, `breakdown` JSONB) ; graphe 30 jours dans STATS.
8. **Weekly rank-up** : dimanche 08:00 (cron weekly existant) : écran "Week in review" (XP, meilleur domaine, rival vainqueur, bounties, loot) + bulletin.
9. **Achievements** : onglet STATS › Achievements façon stats GTA (liste, barres de progression vers le prochain palier, date d'obtention, rareté arbitraire affichée).

---

## 9. Calendrier intégré

- Composant unique `components/business/calendar.tsx` (modes `strip7 | week | month`), sources : `BizCalendarEvent`, `BizTask.dueAt`, `life_missions.expires_at`, logs d'habitudes, captures, événements ICS (`GOOGLE_CALENDAR_ICS_URL`, cron 15 min, `source = google`, lecture seule). Couleurs par source en `--g-*`. Événement avec lieu → blip sur la carte le jour même. Création en modale `.glass`.
- LIVE = `strip7` ; BUSINESS › Calendar = `week`/`month` ; téléphone › Missions = liste du jour.

---

## 10. Icônes et micro-animations

`lucide-react` + `framer-motion`, règles : icône de sidebar qui "respire" au survol, badge qui pop à l'incrément, cash qui tick, barre d'XP qui glisse avec traînée lumineuse, blip actif qui pulse, radar qui balaie, point live qui bat, météo animée, coche d'habitude qui éclate en 6 particules de la couleur du domaine. **Jamais** d'animation de carte au scroll ni de fade-in de section. `prefers-reduced-motion` respecté partout (`useReducedMotion`).

---

## 11. Livraison (6 phases, commit à chaque fin, build + boundary verts)

1. **Nav** : sidebar nettoyée (un clic = une page, 12 entrées, sous-onglets internes), header (heure + météo), route météo. Toutes les routes existantes répondent encore.
2. **LIVE** : grille complète, notifications GTA, graphes vivants, tasks, week strip, rivals, échelle typographique (§15.1), `CastFace`/`CastTile` (§15.2).
3. **MAP** : loader, style jour/nuit, blips, `life_places` + Discover, légende, mission sheet, waypoint ; **missions géolocalisées par le director et par le pulse** (chaque mission à lieu a son blip, chaque blip a sa mission).
4. **Cast vivant + téléphone + radio** : chatter, réactions, messages, apps, stations, Spotify embed, ambiance.
5. **Gamification** : bounty, multiplicateur, random events minutés, loot, heat cool-down, streak lost, vice score, weekly, achievements.
6. **Autonomie** (§13) et fluidité (§14) : pulse cron, bindings OpenAI, quiet hours, zéro double-clic, ducking audio. **La phase 1 inclut déjà §14.1 (double-clic) : c'est le premier commit du LOT.**

## 12. Vérification

1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts à chaque phase.
2. Sidebar : 12 entrées, aucun groupe à un seul lien n'a de sous-menu, chaque ancienne route répond 200 et est atteignable en ≤ 2 clics ; look noir + bordures GTA de LOT20 conservé.
3. LIVE : météo réelle de Phuket (comparer à open-meteo.com), cash qui tick après un snapshot, graphes qui s'animent à la mise à jour, feed chatter qui affiche les lignes à `scheduled_at`, pop-up avec visage et son.
4. MAP avec clé : style papier le jour, Vice la nuit ; Discover remplit ≥ 3 catégories autour de home ; blips de missions ; clic → sheet → Accept ; waypoint tracé ; chaque mission `location` non nulle est un blip, et le blip ouvre la bonne mission. Sans clé : fallback MapLibre, aucune erreur console, bandeau SETTINGS.
5. Radio : roue, station → embed Spotify qui joue ; station sans id → message propre ; ambiance off par défaut, on → boucle liée à la météo ; mixer.
6. Chatter : 2-3 conversations/jour, ≤ 20 appels LLM/jour dans `agent_runs` (`lifesium-chatter`), réactions idempotentes (re-PATCH `fait` → 0 nouvelle ligne), aucune mention de personne réelle hors Gabriel.
7. Téléphone : messages non lus → badge → vibration ; "Call" un personnage → 1 mission max/jour/personnage.
8. Gamification : bounty ×2 vérifié dans le ledger ; multiplicateur affiché et appliqué aux habitudes seulement ; streak cassé → overlay une fois ; heat 5 → WANTED une fois/jour ; vice score à 22:00 ; loot à chaque niveau, jamais deux fois.
9. Autonomie : app fermée, `lifesium-pulse` crée une mission contextuelle (tâche due dans 2 h) et le téléphone sonne à la réouverture ; deux pulses dans le même créneau → 1 seul run ; pas de push entre 23:00 et 06:30 ; `agent_runs` montre les 4 agents sur le provider OpenAI, ≤ 2 $/jour.
10. Fluidité : aucun groupe de nav à un seul lien n'a de sous-menu ; un clic = une page ; transitions ≤ 180 ms ; sons coupés quand l'onglet est caché.
11. Coût : aucune génération LLM/Higgsfield au rendu ; Places jamais relancé sans action ; `git status` sans `.env*`, `.next-*`, sans clé.

---

## 13. Missions autonomes — le jeu vient à toi (ajout du 17/11, priorité haute)

Aujourd'hui les missions n'existent que si on ouvre `/today`. Dans un jeu, **elles arrivent toutes seules**, toute la journée, sur le téléphone et sur l'ordi.

### 13.1 Modèle
- Tous les agents de ce LOT (`lifesium-director`, `lifesium-mission-writer`, `lifesium-chatter`, `lifesium-vision`) passent par `callLlm` avec le provider **OpenAI déjà configuré dans The Factory** (même clé que Skynet, `AgentModelBinding` → `openai_gpt4o_mini` par défaut, `openai_gpt4o` pour la vision). Ajouter les 4 bindings dans la migration (idempotent) ; ne jamais lire la clé ailleurs que dans le driver existant.
- Budget : plafond mensuel du provider déjà géré par `callLlm` ; objectif ≤ 2 $/jour pour tout Lifesium (vérifier dans `agent_runs`).

### 13.2 Cron
`scripts/scheduler.js` (timezone `Asia/Bangkok`, `cronError()` et `autonomy_enabled` respectés) :

| cron | route | rôle |
|---|---|---|
| `0 6 * * *` | `/api/cron/lifesium-director` | brief du matin, 3-5 missions, défis, chatter du jour (existant, étendu) |
| `*/30 7-22 * * *` | `/api/cron/lifesium-pulse` | **nouveau** : relit l'état, pousse ce qui est dû |
| `0 22 * * *` | `/api/cron/lifesium-nightcap` | vice score, debrief Jocko, missions non faites → `expired` + rivaux |
| `0 8 * * 0` | `/api/cron/lifesium-weekly` | existant |

**`lifesium-pulse`** (`lib/lifesium/pulse.ts`), idempotent par créneau de 30 min (`life_pulse_runs(slot UNIQUE)`), fait dans l'ordre :
1. Publie les lignes de chatter dont `scheduled_at` ≤ maintenant (notification `cast_message` + push).
2. **Missions contextuelles** (max 2 par pulse, max 6 par jour hors matin) via `lib/lifesium/triggers.ts` : tâche business due dans < 2 h non faite → mission Operator "Deadline" ; aucune capture depuis 5 h en journée → The Analyst "Where are you?" (capture = preuve) ; habitude du soir non loggée à 20:00 → Healer/Goggins ; 15:00 et aucune mission acceptée → The Quest Giver propose un défi lieu (§5.5) ; météo : soleil → `sun_20`, pluie → `breath_10`/`read_30` ; client sans contact depuis 14 j → Operator "Cold trail" ; The Wildcard 15 %/jour entre 10:00 et 18:00 avec compte à rebours (§8.3). Chaque trigger a un `cooldown_hours` et une clé d'idempotence (`trigger:<key>:<day>`) ; une mission `proposed` non répondue en 2 h → `declined` silencieux (pas de spam).
3. **Appels** : une mission `main` ou un bounty créé par le pulse arrive en `cast_call` (téléphone qui sonne, LOT19 A3) ; les `side`/défis en `cast_message` (SMS).
4. Expire les missions `active` dépassées (rivaux + taunt), vérifie les streaks à risque à 19:00 et 21:30 (`streak_risk`, son + push).
5. Push (LOT17 D2) pour `cast_call`, `mission_proposed` main, `streak_risk`, `bounty`, `cast_message` ; **quiet hours** 23:00-06:30 (file d'attente, livrée au réveil).

### 13.3 Sans serveur de cron
Si `scripts/scheduler.js` ne tourne pas (dev local), le client appelle `GET /api/lifesium/pulse?client=1` toutes les 10 min quand l'app est ouverte (même idempotence par créneau) — le jeu vit tant qu'un onglet est ouvert. En prod Render : worker `node scripts/scheduler.js` (déjà prévu).

---

## 14. Fluidité : zéro double-clic, transitions, sons, musique

1. **Double-clic supprimé** : cf. §2.1. Un clic = une page.
2. **Transitions** : `PageTransition` existant réglé à 180 ms fondu + 6 px de translation, pas plus ; sous-onglets internes avec `layoutId` framer-motion pour la bande active qui glisse ; mission sheet et téléphone en `spring` (stiffness 320, damping 30). Les listes (missions, chatter, notifications) utilisent `AnimatePresence` pour l'entrée/sortie. Skeletons `.shimmer` sur toute donnée en attente, jamais de layout shift (hauteurs réservées).
3. **Prefetch** : `next/link` prefetch sur les 8 onglets ; SWR `keepPreviousData` partout ; mutations optimistes sur Accept / Decline / Log habit / Mark done.
4. **Sons de notification** : `tick` (SMS), `ring` (appel), `bounty`, `blip`, `cash`, `level`, `fail` — un fichier chacun, CC0, mixer dans SETTINGS › Game, volume effets par défaut 0,5, **respect de l'onglet inactif** (pas de son si `document.hidden`, le push prend le relais).
5. **Musique de fond** : la radio (§4) peut être **mise en lecture auto au chargement** si `gta_radio_autoplay` (après première interaction, politique navigateur) ; mémorise la station et reprend ; baisse à 0,3 pendant un appel entrant ou un overlay (ducking), remonte après. Ambiance météo (§4.3) mixée en dessous.
6. **Animations** (§10) + title cards (LOT19 A2) : chaque événement de jeu a **un** moment visuel et **un** son, jamais deux. Budget d'animation : 60 fps sur MacBook, aucune animation CSS sur `box-shadow`/`filter` en continu (utiliser `transform`/`opacity`).

---

## 15. Typographie et images des personnages (ajout du 17/11)

### 15.1 Fontes — une échelle, trois rôles
Les notifications et la plupart des textes sont aujourd'hui trop petits, trop gris et sans hiérarchie. Échelle unique dans `app/globals.css` (tokens `--fs-*`), appliquée partout :

| rôle | fonte | taille / poids | usage |
|---|---|---|---|
| **Display** | `--gta-display` (Anton), italique, majuscules, letter-spacing .01em | 40 / 28 / 22 px | titres de mission, nom de personnage sur une tuile, title cards, chiffres héros (cash, XP) |
| **UI** | Geist Sans | 15 px corps (pas 13), 17 px titres de carte 600, 13 px secondaire, 12 px `.label` uppercase .08em | tout le reste |
| **Data** | Geist Mono, `tabular-nums` | 13 px | compteurs, heures, XP dans les listes, HUD |

Règles : corps **15 px minimum** et `--text-primary` pour tout texte qu'on lit ; `--text-secondary` seulement pour les métadonnées ; contraste ≥ 4.5:1 sur noir ; line-height 1.5 corps / 1.1 display. **Notifications** (pile, cloche, toasts) : nom du personnage en Display 18 px, message en UI 15 px blanc, heure en Data 12 px, visage 44 px. Supprimer tout `font-size` < 12 px et tout texte `opacity < .6` dans les composants.

### 15.2 Les personnages apparaissent toujours avec leur image
`components/gta/cast-face.tsx` (`<CastFace keyName size />`, rond, bordure 2 px couleur du domaine, fallback silhouette jamais une lettre) et `<CastTile keyName />` (3:4, image `public/cast/<key>.jpg`, nom en Display italique en bas sur dégradé noir). Obligatoire dans : The Call, cartes de mission, mission sheet de la carte, pile de notifications, cloche, téléphone (messages, contacts, appel), feed chatter, rivals, `/cast`, title cards (`mission_start` montre la tuile du donneur à droite du titre), et le brief du matin. `grep -rn "slice(0, *1)" components` → 0.

### 15.3 Graphes
Au moins ces graphes, tous Recharts, `.chart-frame`, `ChartTooltip`, couleurs `--g-*` : Live (XP 30 j area · semaine par domaine radar · cash 90 j line · vice score 30 j bars), Character (poids/MG 90 j, streaks par habitude en heatmap 12 semaines façon GitHub, points par domaine en barres), Revenue (MRR, encaissé/attendu, par client), Rivals (toi vs rivaux 30 j, lignes). Chaque graphe a un état vide dessiné (ligne pointillée + "No data yet — first capture starts the chart").

---

## 16. Le contenu du jeu existe déjà — le brancher, pas le réinventer (ajout du 17/11)

Gabriel a fourni le contenu ; Codex le branche.

| Quoi | Où | État |
|---|---|---|
| Arc narratif (7 chapitres par rang, rythme quotidien, règles d'écriture) | `prompts/lifesium/narrative-arc.md` | écrit |
| Prompts agents : director, mission-writer, chatter, vision, pulse | `prompts/lifesium/agents/*.md` | écrits — **à charger tels quels** par `callLlm` (system prompt = fichier + bible du personnage + arc), jamais réécrits en dur dans le code |
| 31 bibles de personnages (voix, 10 lignes, interdits, triggers, fallback_lines) | `prompts/lifesium/cast/<key>.md` | réécrites — remplacent les anciennes génériques |
| Habitudes (15, dont le **protocole du matin** : miroir, lit, balance, première lumière, bureau), 39 templates de défis, 21 missions d'histoire, objectifs par défaut, 12 badges | `migration/data/lifesium-content.json` + `migration/seed-lifesium-content.js` | seedé (templates, habitudes, badges) ; story missions et goals en attente de tables |

À construire dans ce LOT :
1. **`life_story_missions`** (`key` unique, `chapter`, `title_seed`, `giver_key`, `domain`, `proof`, `xp`, `points`, `description`, `completes_when` JSONB, `status` `locked|available|completed`, `completed_at`) + seed depuis le JSON. `lib/lifesium/story.ts` évalue `completes_when` (vocabulaire fermé : `protocol`, `template`, `habit`+`streak`, `all_habits_day`, `biz_clients_status`, `biz_payment_status`, `goal_metric`, `heat_zero_days`, `two_photos_gap_hours`, `habit_same_day`, `manual_note`) après chaque `awardXp` et au nightcap ; une mission d'histoire complétée = overlay `mission_passed` + ligne de chatter + XP. Le chapitre courant (par rang) est affiché sur Character avec ses missions d'histoire restantes.
2. **Protocole du matin** : `life_protocols` (ou constante en code + `completes_when`) ; les 5 habitudes avant 10:00 → bonus 25 XP + streak de protocole + badges `protocol_7/30/90`. Le brief de 06:00 le rappelle, l'Officer l'inspecte à 09:30.
3. **Goals** (LOT17 B) seedés depuis `goals_defaults` avec `note` visible dans Settings › Goals (placeholders à corriger par Gabriel : MG %, poids, épargne, MRR).
4. Les `conditions` des templates ont de nouvelles clés : `location_category` (la mission doit être posée sur un `life_places` de cette catégorie), `timed_minutes` (compte à rebours Wildcard), `requires_heat_min`, `requires_feature` (`finance`), `days_of_week`. Le director et le pulse les respectent.
5. `fallback_lines` des bibles = pool utilisé par le chatter quand le budget LLM du jour est atteint.

## Hors scope
Navigation GPS temps réel, OAuth Spotify, TTS des personnages, Street View, assets/sons/polices extraits de GTA, bureau virtuel, WhatsApp.
