# LOT 22 — Le monde vivant : direction visuelle poster, art généré, données live, modes Gym / Work / Ride, économie de jeu

## 0. Objectif et prérequis

Gabriel veut ouvrir l'app chaque jour et **jouer sa vie** : à la salle, au travail, sur le vélo. Les références (`design-reference/mood/`, privées, lire `README.md`) donnent la direction : affiches de coucher de soleil violet-rose-orange avec palmiers et skyline néon, grand logotype en dégradé, carte sombre avec blips roses lumineux et légende de régions, menu liste de personnalisation (ligne sélectionnée en blanc, argent vert en haut à droite, barres de stats en bas à droite).

**Prérequis** : LOT21 phase 1 à 3 au minimum (sidebar web conservée, live board, carte Google). Si un composant de LOT21 manque, le construire ici en suivant LOT21. Règles repo inchangées : UI en anglais, migrations via `migration/_db.js` + schéma Prisma manuel + `npx prisma generate`, zéro `nerve_*`, `npm run db:check-boundary`, `callLlm` pour tout texte, **rien ne casse sans clé**, aucun secret en dur, jamais lire `.env*` dans un prompt ou un log.

**Ce LOT modifie deux règles antérieures** :
1. L'art de missions, régions et scènes est généré par le **modèle image OpenAI** (même clé que Skynet, driver à créer, §2.2), plus par Higgsfield. Les portraits du cast restent les tuiles locales de `public/cast/`.
2. La carte par défaut devient le style **nuit Vice** de la référence (§6). Le style papier clair devient l'option jour.

**Interdits visuels** : ne jamais reproduire de logo, logotype, personnage ou asset d'un jeu existant ; ne jamais passer les références en entrée d'un modèle image ; aucun nom de jeu, d'éditeur ou de personne réelle dans un prompt image. On s'inspire d'une ambiance (couleurs, composition), pas d'une marque.

---

## 1. Kit visuel "poster" (phase 1)

Palette de jeu et échelle typographique de LOT21 §1 et §15 inchangées. On ajoute :

- **Logotype maison** : `components/gta/wordmark.tsx`, `LIFESIUM` en `--gta-display` italique majuscule, remplissage dégradé `--g-vice-pink → --g-vice-orange → --g-challenge`, contour noir 3 px, halo doux, ombre portée. Utilisé dans le header, les title cards, les écrans de chargement. SVG, pas d'image.
- **Cartes poster** (`components/gta/poster-card.tsx`) : ratio 3:4, image plein cadre, dégradé noir en bas, titre en display, donneur en `CastFace`, XP en pastille. Utilisées pour les missions (The Call, Missions), les régions, les boss, les rewards.
- **Scènes de fond** (`components/gta/scene-backdrop.tsx`) : bandeau 16:9 en haut du live board, 4 variantes (`dawn`, `day`, `golden`, `night`) choisies par heure et météo, fondu enchaîné 1,2 s, calque SVG de palmiers qui oscille de 1° (transform uniquement). Fallback sans image : dégradé CSS équivalent.
- **Menu liste "Customs"** (`components/gta/gta-menu.tsx`) : bandeau d'en-tête, lignes label à gauche / valeur à droite, **ligne sélectionnée blanche texte sombre**, séparateurs fins, navigation ↑ ↓ Entrée Échap, panneau de détail avec barres de stats en bas à droite, solde vert en haut à droite avec ombre. Usage limité à : Customs (boutique §8), sélecteur de mission sur `/missions`, choix de mode (§5), Settings › Game. Ne pas l'étendre au reste de l'app.
- **Title cards** (LOT19) passent au traitement logotype : display italique, dégradé, contour.

Tout reste sur fond noir, couleur uniquement sur bordures, barres, glyphes, titres, blips, graphes, images.

## 2. Art généré par le modèle image OpenAI

### 2.1 Quoi générer (une fois, mis en cache, jamais au rendu)

| Lot | Quantité | Format | Source des sujets |
|---|---|---|---|
| Missions : un visuel par `life_challenge_templates` (39) | 39 | 3:4 | `migration/data/lifesium-art.json` |
| Missions d'histoire (21) + 7 chapitres | 28 | 3:4 et 16:9 | arc narratif |
| Régions de Phuket (13) | 13 | 16:9 | §6.3 |
| Scènes de fond | 4 | 16:9 | aube, jour, heure dorée, nuit |
| Bosses hebdo (6 archétypes) | 6 | 3:4 | §8.3 |
| Planques (6) | 6 | 16:9 | LOT17 C |
| Rewards types (8) | 8 | 1:1 | §8.1 |

Total initial ≈ 104 images, **qualité basse ou moyenne**. Plafond mensuel `LIFESIUM_ART_MONTHLY_CAP_USD` (défaut 4) vérifié avant chaque appel ; le coût réel est loggé dans `agent_runs`. Vérifier le tarif du modèle avant le premier lot et afficher l'estimation dans la console du script. Régénération uniquement sur demande explicite (`--force <key>`).

### 2.2 Implémentation
- `lib/llm/drivers/openai-image.ts` : appel Images API (modèle `LIFESIUM_IMAGE_MODEL`, défaut `gpt-image-1`), clé lue **uniquement** par le driver existant, retour base64, upload Cloudinary via le pattern `app/api/upload/sign/route.ts`, URL stockée en base. Agent `lifesium-art` déclaré dans `callLlm`/`agent_runs` pour le suivi de coût.
- `prompts/lifesium/art/style.md` : préfixe de style commun : « illustration d'affiche stylisée, peinture numérique, coucher de soleil tropical dégradé violet-rose-orange, silhouettes de palmiers, skyline néon lointaine, éclairage de contre-jour chaud, ambiance cinématographique, personnages originaux de dos ou de profil, aucun texte, aucun logo, aucun visage de personne réelle ». Chaque sujet de `lifesium-art.json` ajoute une ligne de scène (ex. `run_5k` : « coureur de dos sur une plage au crépuscule, vagues, lumière rose »).
- `scripts/lifesium-art.ts` : idempotent (saute les clés déjà dotées d'une URL), `--only <lot>`, `--dry-run` (liste + coût estimé), respecte le plafond, s'arrête proprement à la limite. Colonnes `image_url` ajoutées par `migration/add-lifesium-art.js` sur `life_challenge_templates`, `life_story_missions`, `life_regions`, `life_bosses`, `life_properties`, `life_rewards`, et `life_character.meta.scenes`.
- Jamais d'appel image au rendu d'une page, jamais de texte demandé dans l'image (les modèles le rendent mal) : les titres sont rendus en CSS par-dessus.
- Sans clé ou plafond atteint : fallback dégradé CSS par domaine, aucune erreur visible.

---

## 3. Données live (phase 2)

### 3.1 Conditions de Phuket
`GET /api/lifesium/conditions` (cache serveur 15 min) agrège Open-Meteo, sans clé : forecast (température, `precipitation_probability`, `uv_index`, `sunrise`, `sunset`, vent), **marine** (`wave_height`, `wave_period`) et **air quality** (`pm2_5`). Carte "Conditions" sur LIVE et dans le téléphone : icône animée, UV avec échelle colorée, hauteur de vagues, qualité de l'air, lever/coucher, et trois **verdicts** calculés côté serveur (`lib/lifesium/conditions.ts`) :
- `sea_ok` : vagues < 1,5 m et pas d'orage ;
- `ride_ok` : pas d'orage, pluie < 40 %, PM2.5 < 55 ;
- `sun_window` : UV < 8 ou hors 11:00-15:00.
Ces verdicts alimentent le director et le pulse : jamais de mission de baignade si `sea_ok` est faux, jamais de mission de soleil entre 11:00 et 15:00 quand UV ≥ 8 (message "sunscreen, shade, short"), mission vélo seulement si `ride_ok`. Les missions "soleil" restent des missions de lumière du matin et de fin de journée, jamais des défis de bronzage prolongé.

### 3.2 Newsroom : l'agent d'actualité
- Tables : `life_news_sources` (`id`, `key`, `kind` `rss|atom|hn|reddit|x`, `url`, `weight`, `active`), `life_news_items` (`id`, `source_id`, `url` unique, `title`, `published_at`, `raw_summary`, `score` 0-10, `headline`, `why_it_matters`, `tags` JSONB, `state` `new|read|saved|dismissed|sent_to_factory`, `created_at`).
- Sources par défaut seedées, **toutes éditables dans Settings › Game › News** : Hacker News (API officielle `topstories`), flux RSS des blogs IA majeurs, TechCrunch IA, The Verge IA, arXiv `cs.AI`, un subreddit IA. Les URLs exactes sont à **vérifier au build** ; une source qui échoue est sautée et loggée, jamais bloquante. Pas de scraping de pages sans flux.
- Cron `*/30 * * * *` `/api/cron/lifesium-newsroom` (scheduler existant, `cronError()`) : fetch, dédoublonnage par URL, puis **un seul appel groupé** (20 items max) à l'agent `lifesium-newsroom` (`openai_gpt4o_mini`, même clé que Skynet, via `callLlm`) avec `prompts/lifesium/agents/newsroom.md` : score de pertinence 0-10 pour *un opérateur d'automatisation IA pour agences B2B*, titre réécrit en une ligne, une phrase "pourquoi ça compte pour La Forge", tags. Plafond 10 appels/jour.
- **Breaking** : score ≥ 9 → notification `news_breaking` (visage de The Hacker, son `tick`, push), max 3/jour. Un breaking peut déclencher une mission side "Hot Take" (The Creator : publier une prise de position dans les 24 h, bounty ×2 si dans les 3 h) via le pulse ; la gate humaine `posted` de la Content Factory reste intacte.
- **Humain d'abord** : bouton "Send to Content Factory" crée un brouillon **explicitement étiqueté sans pilier** après clic ; l'agent ne publie, n'écrit ni n'exécute jamais rien seul.
- Affichage : **bandeau défilant** en bas du live board façon flash info (5 derniers titres, pause au survol, clic ouvre le détail), panneau "Newsroom" (liste, filtres All / Saved / AI, boutons Read / Save / Dismiss / Send), et un fil "Intel" dans le téléphone. Lire 3 items et en sauvegarder un = mission quotidienne "Intel" de The Librarian, **XP minuscule plafonnée à 1 fois par jour, `verified = false`**.

### 3.3 Fil X (Twitter)
Deux niveaux, le premier suffit :
1. **Par défaut, sans coût** : timelines intégrées officielles (`platform.twitter.com/widgets.js`, thème sombre) pour les comptes et listes saisis dans Settings › Game › X. Chargement différé, dégradation propre si le widget est bloqué ou si l'utilisateur n'est pas connecté à X dans le navigateur.
2. **Optionnel** : si `X_BEARER_TOKEN` est défini, lecture des timelines de la watchlist toutes les 15 min via l'API officielle v2, items injectés dans `life_news_items` (`kind: x`) et scorés comme le reste. **L'accès API X est payant et ses limites changent** : vérifier le tarif actuel avant d'activer, garder le budget agentique total ≤ 20 $/mois, rester sous un plafond d'appels configurable (`X_MAX_READS_PER_DAY`). Jamais de scraping, jamais de compte Gabriel utilisé pour poster : lecture seule.

---

## 4. Contenu des missions illustré
Chaque mission (template, histoire, bounty, side) s'affiche en **carte poster** avec son visuel §2.1, son donneur en `CastFace`, sa preuve attendue en icône, sa récompense en pastille, sa distance en km si elle a un lieu. Les missions sans image (nouveau template) tombent sur le dégradé du domaine. Les liens "Show on map" ouvrent la fiche sur la carte.

---

## 5. Modes : Gym, Work, Ride (phase 3)

Sélecteur de mode (composant `GtaMenu` compact, raccourcis `G` `W` `R`) dans le header : **Live · Gym · Work · Ride**. Entrer dans un mode joue la title card "MISSION START", sélectionne la station radio adaptée (`goggins_fm` / `builder_lab` / `vice_fm`), applique le HUD du mode et verrouille les distractions (notifications non critiques mises en file). Sortir joue "MISSION PASSED" avec le récapitulatif.

### 5.1 Gym Mode (`/mode/gym`)
Séance proposée par The Trainer (liste d'exercices depuis un gabarit éditable), **saisie de séries** (charge × reps, un tap), **minuteur de repos** en anneau, détection de **PR** (comparaison à l'historique, overlay "NEW RECORD"), photo de début et de fin via Capture, musique en fond, compteur de volume en direct.
Tables : `life_workouts` (`id`, `started_at`, `ended_at`, `template_key`, `capture_start_id`, `capture_end_id`, `verified`), `life_workout_sets` (`id`, `workout_id`, `exercise`, `weight_kg`, `reps`, `created_at`).
Anti-triche : XP de séance calculée **côté serveur** (formule de volume plafonnée, ex. 30 XP de base, +1 par 10 séries utiles, plafond 60) ; sans photo de début **et** de fin, séance `verified = false` et XP ÷ 2 ; un PR ne rapporte son bonus que si une capture a été prise pendant la séance ; durée minimale 20 min ; une seule séance vérifiée par jour.

### 5.2 Work Mode (`/mode/work`)
Sessions de focus 25 ou 50 min liées à une `BizTask` (sélecteur de tâche, "mission en cours" épinglée), compteur de sessions du jour, **compteur d'outreach** (+1 manuel, `verified = false` seul), nombre de pertes de focus (onglet masqué, juste affiché, jamais puni), musique de focus, et à la fin un bouton "Mark task done" qui passe par la route LOT16 existante (XP et missions liées se déclenchent là, pas ici).
Tables : `life_focus_sessions` (`id`, `task_id` nullable, `started_at`, `ended_at`, `planned_minutes`, `outreach_count`, `blur_count`, `verified`).
Anti-triche : XP de focus uniquement à la complétion d'une session ≥ 20 min, plafonnée à 4 sessions XP par jour ; le gros XP reste celui de la tâche faite (donnée réelle) ; l'outreach saisi à la main ne rapporte que si une capture de la liste envoyée ou une `BizTask` acquisition `fait` l'accompagne.

### 5.3 Ride Mode (`/mode/ride`, vélo, course, marche)
Chronomètre, distance, vitesse, **tracé en direct sur la carte nuit** (Geolocation `watchPosition`, échantillonnage 5 s, **Wake Lock** pour garder l'écran allumé), allure, séparateurs au km, station radio, et à l'arrivée un récapitulatif avec l'itinéraire.
Tables : `life_activities` (`id`, `kind` `ride|run|walk`, `started_at`, `ended_at`, `distance_m`, `route` JSONB simplifié, `source` `gps|photo|manual`, `verified`, `flags` JSONB).
**Sécurité d'abord** : au-dessus de 8 km/h l'écran passe en HUD minimal à gros chiffres, **aucune interaction** pendant le mouvement, aucune mission qui exige le téléphone en roulant, rappel casque et prudence au démarrage. Limite honnête : un PWA iPhone ne suit pas le GPS écran verrouillé ; l'écran reste allumé (Wake Lock) ou Gabriel prend une capture de sa montre ou de son appli de sport à l'arrivée, la vision (`cardio`) valide en `source: photo`.
Anti-triche : plausibilité (vélo ≤ 60 km/h, course ≤ 25 km/h, marche ≤ 8 km/h, sauts de position signalés dans `flags`), distance calculée côté serveur depuis `route`, activité sans trace ni photo = `verified = false`, XP ÷ 2.

Les trois modes appellent `awardXp` avec `sourceType` dédié (`workout`, `focus_session`, `activity`) et passent par l'idempotence existante.

---

## 6. Carte : style affiche nuit et régions (phase 4)

### 6.1 Style nuit par défaut (référence : carte sombre à blips roses)
Remplace le style nuit de LOT21 §5.2 : terre `#0a1f24`, végétation `#0c2a22`, eaux peu profondes `#0e4a55` avec liseré turquoise, eaux profondes `#050b1a`, autoroutes `#ff4fa3` avec halo, routes mineures `#7a3b6e` à 50 %, labels blancs, **noms de régions en display avec sous-titre en mono** ("PATONG · NIGHTLIFE & BEACHES"). Blips : disque rose lumineux avec halo pulsant, glyphe blanc. Toggle jour = style papier LOT21. Boussole en haut à droite, titre "PHUKET" en logotype dégradé en haut à gauche.

### 6.2 Légende façon "Region guide"
Panneau `.glass` : icônes et compteurs pour Régions, Missions, Lieux (gym, café, plage, coworking), Clients, Planques, Captures ; cases à cocher ; "Missions only".

### 6.3 Régions et complétion
Table `life_regions` (`id`, `key`, `name`, `tagline`, `lat`, `lng`, `radius_m`, `image_url`). Seed approximatif (à vérifier via Places puis ajustable) : Patong, Kata, Karon, Kamala, Surin, Bang Tao, Nai Harn, Rawai, Chalong, Phuket Town, Cape Panwa, Nai Yang, Mai Khao.
Chaque lieu et chaque mission géolocalisée est rattaché à la région la plus proche. **Complétion de région %** = (lieux visités + missions vérifiées complétées dans la région) / cibles de la région (calculées à partir du nombre de lieux découverts, plancher 8). Affichée sur la carte (anneau par région), dans `/character` (complétion globale de l'île) et en carte poster. Première visite d'une région = overlay et +10 points `social`, idempotent.

---

## 7. Notifications de monde
Nouveaux kinds : `news_breaking`, `weather_alert` (orage, UV ≥ 10, vagues ≥ 2 m), `region_unlocked`, `boss_spawned`, `boss_defeated`, `reward_redeemed`, `season_tier`. Tous passent par la pile GTA, le son associé et le push, avec visage du personnage concerné (The Hacker pour les news, The Local pour les régions et la météo, The Quest Giver pour les boss, The Investor pour les rewards).

---

## 8. Économie de jeu (phase 5)

### 8.1 Portefeuille et boutique Customs
Le ledger d'XP reste intact et ne baisse jamais. **Les points dépensables** vivent dans un second ledger append-only `life_wallet_events` (`id`, `kind` `earn|spend`, `amount`, `ref_type`, `ref_id`, `created_at`, trigger Postgres interdisant UPDATE/DELETE) ; `earn` est alimenté par `awardXp` (points déjà calculés), `spend` par la boutique ; solde = somme. La boutique **Customs** (`/character › Customs`, composant `GtaMenu`) vend : stations de radio, scènes et fonds, titres, packs de lieux, et des **perks temporaires plafonnés** (ex. +5 % XP sur un domaine 7 jours, une activation par semaine).
**Récompenses réelles** : table `life_rewards` (`name`, `cost_points`, `cooldown_days`, `real_world` bool, `image_url`) où Gabriel définit lui-même ses récompenses (un bon dîner, un week-end, un achat) ; l'échange demande une **confirmation explicite** et crée `life_reward_redemptions`. L'app ne dépense jamais d'argent réel.
Le récapitulatif "Customs" affiche le solde en vert en haut à droite et le détail de l'item avec ses barres.

### 8.2 Combos
Compteur du jour : 3 domaines distincts vérifiés = **TRIPLE THREAT**, 5 = **FULL SPECTRUM**. Bonus de +10 % puis +20 % de l'XP du jour, calculé **une seule fois au nightcap** depuis le ledger, idempotent. Jauge de combo visible en direct sur LIVE.

### 8.3 Boss hebdomadaire
Chaque dimanche le director choisit un **boss** parmi 6 archétypes liés aux objectifs (ex. "The Pipeline" : 2 calls bookés ; "The Distance" : 15 km ; "The Publisher" : 5 pièces ; "The Mirror" : 5 miroirs + 3 séances ; "The Ledger" : 5 jours sans dépense ; "The Debt" : relancer tous les prospects froids). Barre de vie qui baisse avec les événements vérifiés correspondants. Victoire = XP importante, loot (Customs), overlay, ligne de chatter, bulletin. Tables `life_bosses` (`week`, `archetype`, `hp`, `hp_max`, `status`, `image_url`) et événements dérivés du ledger.

### 8.4 Saisons
Saison de 4 semaines avec thème et 10 paliers (`life_seasons`, `life_season_tiers`) ; XP de saison = somme du ledger sur la période ; chaque palier débloque un item Customs. Écran "Season" avec la piste de paliers.

---

## 9. Livraison (5 phases, commit à chaque fin, build + boundary verts)
1. **Kit visuel + art** : wordmark, poster-card, scene-backdrop, gta-menu, title cards logotype, driver image, script d'art et `lifesium-art.json`, génération du lot initial après `--dry-run` validé.
2. **Live** : conditions et verdicts, newsroom (tables, cron, agent, ticker, panneau), fil X embed (+ option API), notifications de monde.
3. **Modes** : Gym, Work, Ride avec tables, anti-triche, sécurité Ride, radio et HUD par mode.
4. **Carte** : style affiche nuit, légende Region guide, régions et complétion, missions rattachées aux régions.
5. **Économie** : wallet, Customs, rewards réelles, combos, boss, saisons.

## 10. Vérification
1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts à chaque phase.
2. `scripts/lifesium-art.ts --dry-run` affiche la liste, le coût estimé et respecte le plafond ; un second run ne génère rien ; aucun appel image au rendu (grep des pages) ; aucun texte ni nom de marque dans les prompts.
3. Live : valeurs Phuket comparées à open-meteo.com (UV, vagues, PM2.5) ; verdicts cohérents ; en forçant `wave_height = 2`, aucune mission de baignade n'est proposée ; en forçant UV 10 à 13:00, aucune mission de soleil.
4. Newsroom : un cycle cron remplit `life_news_items`, dédoublonne, score ≤ 10 appels/jour dans `agent_runs`, un item ≥ 9 crée une notification et jamais plus de 3/jour ; "Send to Content Factory" crée un brouillon étiqueté sans pilier **uniquement après clic** ; source en échec = log, rien ne casse.
5. X : embed visible ou dégradé propre ; sans `X_BEARER_TOKEN` aucun appel API ; avec token, plafond de lectures respecté.
6. Gym : séance avec photos début/fin `verified`, sans photos XP ÷ 2 ; PR sans capture sans bonus ; re-soumission d'une même séance = 0 double crédit. Work : XP de focus plafonné à 4 sessions, outreach manuel seul = non vérifié. Ride : trace GPS plausible, vitesse impossible signalée, écran en HUD minimal et verrouillé au-dessus de 8 km/h.
7. Carte : style affiche nuit, légende, régions avec anneaux de complétion, première visite d'une région une seule fois ; sans clé Google, fallback sans erreur.
8. Économie : trigger Postgres refuse un `UPDATE life_wallet_events` ; achat Customs et rewards réelles avec confirmation ; combo calculé une fois par jour ; boss créé le dimanche, victoire une fois ; palier de saison débloque un item.
9. Design : aucun logo ni asset d'un jeu existant dans le repo livré (hors `design-reference/mood/`, jamais importé), aucun panneau entier coloré, fond noir conservé, textes ≥ 15 px.
10. `git status` : pas de `.env*`, `.next-*`, clés ; `design-reference/mood/` non référencé par le code.

## Hors scope
OAuth Strava ou Apple Health, GPS en arrière-plan écran verrouillé, achat réel déclenché par l'app, publication automatique sur X ou LinkedIn, TTS des personnages, bureau virtuel, WhatsApp.
