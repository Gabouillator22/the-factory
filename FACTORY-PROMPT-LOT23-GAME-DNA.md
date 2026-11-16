# LOT 23 — L.Y.F.E : l'ADN du jeu, la carte vivante, l'autonomie qui marche, l'argent réel

## 0. Pourquoi ce LOT, et dans quel ordre

Gabriel veut **jouer sa vie** : une campagne réelle (Operation Blackwater, puis Operation Leverage), des missions qui apparaissent seules sur une carte de Phuket, de l'argent et du corps connectés à la réalité, des photos comme preuve, un agent qui analyse tout. Un audit du repo (17/11, port 3001, base réelle) montre que **le moteur promis par LOT21 et LOT22 n'est pas là**. Ce LOT commence donc par faire marcher ce qui existe (P0), avant d'ajouter quoi que ce soit.

### Constats de l'audit (faits vérifiés)
1. **La carte n'est pas Google Maps.** `components/lifesium-map.tsx` utilise MapLibre et OpenFreeMap. `@googlemaps/js-api-loader` n'est pas dans `package.json`.
2. **Pas de table de lieux.** Les lieux sont un JSON dans `settings.saved_places` (lat, lng, label). Ni `life_places`, ni `life_regions`, ni catégorie. Aucune carte par type (café, salle, plage).
3. **1 mission sur 15 a une position.** Les autres n'ont aucun blip. Les valeurs de `life_missions.type` sont incohérentes : `MAIN MISSION`, `SIDE` en majuscules à côté de `daily`.
4. **Le pulse n'a jamais tourné** : `life_pulse_runs` est vide, `life_cast_chatter` est vide. Le code (`lib/lifesium/pulse.ts`, 31 lignes) ne gère qu'**un seul déclencheur** (tâche due dans 2 h). Pas de `triggers.ts`, pas de déclencheur "nouvel objectif", pas de dérives aléatoires, pas d'appel au director.
5. **`lib/lifesium/story.ts` mappe les habitudes par nom en dur** (`HABIT_KEYS`). Renommer une habitude casse la logique d'histoire.
6. **Les tables d'argent et de corps n'existent pas** : `life_bank_*`, `life_expenses`, `life_budget_rules`, `life_body_metrics` sont absentes, alors que `/finance` et `/body` répondent.
7. Les routes cron sont bien protégées (401 sans jeton). `/api/lifesium/conditions` et `/api/lifesium/map` répondent 200.
8. Les scripts de seed avalaient leurs erreurs (`process.exit(0)` dans `finally`). Corrigé dans `migration/seed-lifesium-content.js`; appliquer le même correctif à tout script de migration créé ici.

### Ce qui a déjà été livré par Claude (ne pas refaire)
- `prompts/lifesium/player-profile.md` : le profil réel de Gabriel pour tous les agents.
- `prompts/lifesium/narrative-arc.md` : arc complet (deux campagnes, trois modes, journée type, Builder's Trap).
- `migration/data/lifesium-content.json` (v11) : 20 habitudes Winter Arc, 3 protocoles, 63 défis typés par lieu, 18 missions d'histoire, 7 objectifs, 28 badges. Déjà seedé en base.
- `migration/data/lifesium-campaign.json` (v1) : campagnes, chapitres, missions hebdo jusqu'au 31/12, heists, modes, stats, records, récompenses, règles, types de carte, 13 régions de Phuket, défauts de finance, calendrier des demandes de photo.
- Cast : le **Mentor** (tuile, bible, ligne en base). 32 tuiles dans `public/cast/`.
- Références : `design-reference/roster/` (planches de personnages), `design-reference/mood/` (ambiance affiche, carte sombre, menu liste), `design-reference/gta-v-mechanics.md` (mécaniques retenues, adaptées, écartées).

Ordre : **P0** faire marcher la carte et l'autonomie, avec un auto-test. **P1** campagne et heists. **P2** modes, stats, médailles, records. **P3** argent réel, repas, agent analyste, historique. **P4** règles de vie (Top 3, jours de bureau, taxe du Builder, stand down). **P5** ADN visuel. Chaque phase : `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts, auto-test vert, commit.

Règles repo inchangées : UI en anglais, migrations via `migration/_db.js` puis schéma Prisma manuel puis `npx prisma generate`, zéro `nerve_*`, `callLlm` pour tout texte (OpenAI, clé Skynet déjà configurée), rien ne casse sans clé, aucun secret en dur ni lu dans un log, **aucune suggestion IA exécutée sans confirmation de Gabriel**.

## 1. Marque : L.Y.F.E — Leverage Your Full Existence
Remplacer `LIFESIUM` par `L.Y.F.E` dans toute l'interface : wordmark (`components/gta/wordmark.tsx`, dégradé rose, orange, violet), sidebar, `<title>`, metadata, title cards, notifications. Sous-titre : "Leverage Your Full Existence". **Les identifiants internes ne changent pas** (`life_*`, `/api/lifesium`, `LIFESIUM_*`, `lib/lifesium`). Aucune migration pour ça.

## 2. ADN du jeu : références à respecter
- **Personnages** : `design-reference/roster/roster-board-1.png` et `roster-board-2.png`. Nom en condensé italique blanc majuscule (`--gta-display`), icône ligne blanche à gauche, sous-titre fin, une ligne de description, ciel violet-rose, palmiers, tuiles à séparateurs obliques. Tuiles prêtes dans `public/cast/` (`<key>.jpg` portrait 3:4, `<key>-face.jpg` visage rond).
- **Ambiance** : `design-reference/mood/` (README inclus). Coucher de soleil dégradé, skyline néon, grand logotype en dégradé, carte sombre à blips roses lumineux avec légende de régions, menu liste à ligne sélectionnée blanche. **Direction visuelle uniquement** : jamais importées dans le code, jamais données à un modèle image, jamais calquées. Aucun logo, logotype, personnage ou asset d'un jeu existant.
- **Mécaniques** : `design-reference/gta-v-mechanics.md`. Le tableau "adopt / adapt / skip" fait foi. Écarté sur décision : bourse interne, polices Pricedown/Chalet, "Wasted/Busted" (on utilise STAND DOWN), radar, pause menu.
- **Couleurs** : fond noir Skynet conservé, bordures et dégradés GTA de LOT20, palette de jeu de LOT21 §1, plus les accents de mode : Architect `#65B4D4`, Athlete `#ABEDAB`, Vanguard `#FFA357` (déjà dans `lifesium-campaign.json`, section `modes`).

---

## P0. FAIRE MARCHER : carte Google Live et autonomie

### P0-A. Données et corrections préalables
1. Migration `migration/add-lifesium-world.js` (idempotente, erreurs visibles) :
   - `life_places` : `id`, `name`, `map_type` (enum de `lifesium-campaign.json › map_types` de kind `place`), `lat`, `lng`, `region_key`, `source` (`manual|google|seed`), `google_place_id` nullable unique, `rating` nullable, `favorite`, `visited_count`, `last_visited_at`, `created_at`.
   - `life_regions` seedée depuis `lifesium-campaign.json › regions` (coordonnées approximatives, à affiner via Places puis éditables).
   - `life_missions` : ajouter `place_id` (FK nullable), `map_type` (text), `region_key`, `bounty` (bool). **Normaliser `type`** : `UPDATE life_missions SET type = lower(...)` vers l'enum `main|side|daily|challenge|story|random|bounty|deadline|weekly`, puis `CHECK`. Valider l'enum côté API.
   - `life_habits` : ajouter `key` (unique, backfill depuis `HABIT_KEYS` et le JSON) et `rules` (JSONB : `before_local`, `medals`, `metric`, `mode`). **Supprimer `HABIT_KEYS` de `story.ts`** et lire la clé en base. Le seed doit renseigner `key` et `rules` depuis `lifesium-content.json`.
   - Migrer `settings.saved_places` vers `life_places` (une fois, sans perte).
2. Ajouter à l'enum de métriques de `life_goals` : `outbound_closes`, `perfect_days_streak` (déjà seedés).
3. Interpréter les nouvelles clés de `completes_when` dans `lib/lifesium/story.ts` : `heist`, `biz_client_source`, `quota_medal`, `goal_metric` (avec `checkpoints_in_row`, `target_date`), `habit` (avec `min_value`, `count`, `medal`), `protocol` (avec `window_days`, `window`), `after`, `weekly_conversations`. Une clé inconnue ne doit jamais valider une mission.

### P0-B. La carte : Google Maps, vivante, par type de mission
**Moteur.** `@googlemaps/js-api-loader` (API courante : `importLibrary`), clé `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (Maps JavaScript et Places API New activées, restriction par référent côté Google Cloud, facturation activée). Un seul loader partagé dans `lib/gta/maps.ts`. **Sans clé** : le composant MapLibre existant reste le repli, mêmes blips, bandeau "Google Maps key missing" dans Settings › Game.
**Style** : JSON `styles` sans `mapId`, blips en HTML via `OverlayView`. Si `mapId` est défini, Google ignore `styles` : choisir l'un ou l'autre et le documenter dans le code. Deux styles dans `lib/gta/map-style.ts` : **nuit Vice** par défaut (référence carte sombre : terre `#0a1f24`, végétation `#0c2a22`, eaux peu profondes `#0e4a55`, eaux profondes `#050b1a`, autoroutes `#ff4fa3` avec halo, routes mineures `#7a3b6e` à 50 %, labels blancs, noms de régions en display avec sous-titre en mono) et **jour papier** (terre `#d9d4c7`, eau `#8fbfe6`, routes blanches).
**Live.** Couche trafic Google (`TrafficLayer`, interrupteur), position de Gabriel en direct (`watchPosition`, flèche blanche), rafraîchissement des blips toutes les 15 s via SWR, météo et verdicts de mer sur la carte, bascule jour/nuit selon le lever et le coucher réels. Zoom molette, pincement, double clic, boutons, recentrage sur Chalong.

**Chaque mission a un blip.** Règle dure, vérifiée par l'auto-test :
- `assignPlace(mission)` : lit `conditions.map_type` du défi. Si le type est un lieu (café, salle, Muay Thai, piscine, coworking, plage, restaurant, point de vue, bureau) il choisit le `life_places` actif le plus proche de Gabriel, de type correspondant, de préférence jamais visité pour `requires_new_place`, et remplit `place_id`, `map_type`, `region_key`, `location`.
- Si aucun lieu de ce type n'existe : la mission est proposée avec un blip **"Choose a place"** pulsant sur la résidence et un bouton qui ouvre la découverte ou l'ajout manuel. Elle n'est jamais invisible.
- Missions sans lieu (data, desk, drops de bureau) : blip sur la **résidence** (cluster).
- **Cluster Résidence** : salle, piscine, coworking et maison partagent les mêmes coordonnées à Chalong ; un seul marqueur "Residence" qui s'éclate en sous-blips au clic.
**Couleurs et formes façon GTA V** (table `map_types` du JSON) : la **couleur de l'anneau = type de mission** (principale jaune avec visage du donneur, side bleue `?`, défi violet `!`, drop aléatoire rose pulsant `?`, bounty vert `$`, expirante rouge pulsante), le **glyphe = catégorie du lieu** (haltère, café, parasol, vagues, gants, portable, mallette). Lieux sans mission : petit disque blanc. Les mêmes types et couleurs dans la légende et sur la fiche.
**Légende** (panneau `.glass`, à gauche) : cases par type avec compteurs, "Missions only", "Night / Day", "Traffic", recherche de lieu, bouton "Discover around me". **Fiche de mission** (à droite) : visage du donneur, titre en display, brief, XP, preuve attendue, lieu, distance, boutons Accept, Show route (lien profond Google Maps), Check in.
**Check-in** : à moins de 120 m du blip, une invite propose la capture ; une mission à lieu ne valide qu'avec une capture prise à moins de 300 m (EXIF ou position du navigateur demandée une fois). Première visite d'un lieu : points `social` une seule fois (idempotent). Première visite d'une région : overlay et +10 points.
**Découverte** : bouton "Discover around me" → Places Nearby Search (New) par catégorie, rayon réglable (8 km), 20 résultats maximum par catégorie, **champs minimaux**, upsert par `google_place_id`, jamais relancé automatiquement (coût). Ajout manuel par clic droit.
**Régions** : anneau de complétion par région (lieux visités plus missions vérifiées dans la région, plancher de 8 cibles), complétion globale de l'île dans `/character`.

### P0-C. L'autonomie : les missions apparaissent seules
**Calendrier de spawn.** Table `life_spawn_slots` (`id`, `day`, `planned_at`, `kind` `random_drop|checkin|nudge`, `consumed_at`, `mission_id`, `source`). À 06:00 le director tire **2 à 4 créneaux aléatoires** entre 06:30 et 20:00, écart minimal 90 minutes, **jamais** entre 21:00 et 06:00 (il dort à 21:00), et **seulement des drops de bureau** (`desk_ok`) pendant la plage protégée 08:00 à 12:00 (deep work). Le pulse consomme les créneaux échus. Aucun tirage au hasard à chaque pulse : le calendrier est stocké, donc auditable et testable.
**Événements métier, immédiats** (pas d'attente du pulse). `lib/lifesium/events.ts` → `onEvent(type, entity)` appelé après la mutation dans les routes LOT16 et dans les routes `life_goals` et calendrier, avec idempotence `event:<type>:<id>`, plafond 3 missions d'événement par jour, file d'attente pendant les heures calmes (livrée à 06:00) :

| événement | effet (toujours une **proposition**, jamais une action) |
|---|---|
| `biz_client_created` (prospect) | mission Operator "First Touch" sous 10 min |
| `biz_project_created` | Strategist propose un **heist** (Scouting, Approach, Setups, Finale) ; ne crée les tâches qu'après acceptation |
| `biz_task_created` due aujourd'hui, priorité haute | mission "Deadline" |
| `biz_calendar_event_created` (appel) | mission "Prep the Call" 30 minutes avant |
| `biz_payment_created` (attendu) | mission "Chase" à l'échéance ; `paye` → célébration, XP, bounty |
| `life_goal_created` ou modifié | le director propose 1 à 3 missions vers cet objectif, avec échéances |
| `news_breaking` | mission "Hot Take" (Creator), bounty ×2 si publiée sous 3 h |
| `weather_window` | soleil bas, mer OK, vélo OK : défis de plage, nage, sortie |

**Vocabulaire fermé de déclencheurs du pulse** dans `lib/lifesium/triggers.ts` (le contrat est `prompts/lifesium/agents/pulse.md`) : `task_due_soon`, `no_capture_5h`, `protocol_slip` (06:45 sans pesée : Jocko appelle), `deep_work_gap` (10:30 sous une session de focus), `evening_habit_unlogged` (20:00), `streak_at_risk` (19:00 et 20:30), `no_mission_accepted_15h`, `sun_window`, `sea_ok_window`, `rain_window`, `client_cold_14d`, `pipeline_empty`, `heat_high`, `bounty_unclaimed`, `office_day_prep` (20:00, demain est un jour de bureau : proposer de le confirmer et de réduire les quotas). Chacun : cooldown, clé d'idempotence, plafond de 6 missions de pulse par jour.
**Le director appelle vraiment le LLM** (`lifesium-director` via `callLlm`, prompt `prompts/lifesium/agents/director.md` plus `player-profile.md` plus l'arc narratif plus les bibles), sortie validée par un schéma strict, une relance, puis **repli déterministe** (choix par règles) si le LLM échoue. Le mission-writer écrit titre et brief ; si lui aussi échoue, la mission part avec `title_seed`. Tout est tracé dans `agent_runs`.
**Fiabilité de l'exécution.** Cause du "jamais tourné" à lever : (1) `npm run scheduler` documenté et lancé en dev ; (2) **repli client** : quand l'app est ouverte, `GET /api/lifesium/pulse?client=1` toutes les 5 minutes, idempotent par créneau de 30 minutes ; (3) **rattrapage** au chargement : exécuter les créneaux manqués (4 au maximum) ; (4) **battement de cœur** : Settings › Game › System status (dernier pulse, prochain, dernière erreur, dernier appel LLM) et notification interne si aucun pulse depuis 3 heures en journée.
**Livraison** : appel (sonnerie) pour main et bounty, SMS pour le reste, pile de notifications avec visage, push, et **Telegram** (voir P4) pour le brief, les appels et les streaks à risque.

### P0-D. L'auto-test : "make sure it all works"
`scripts/lifesium-selftest.ts`, `npm run lifesium:selftest`. Horloge simulée par `LIFESIUM_NOW`. Toutes les lignes créées portent `source = 'selftest'` et sont supprimées à la fin. Il appelle les fonctions de `lib/` directement et, si le serveur tourne, vérifie `/api/lifesium/map`. Il imprime un tableau PASS/FAIL et sort en code 1 au premier échec :

1. Director à 06:00 → 3 à 5 missions, au moins une Operator (acquisition), 2 à 4 créneaux de spawn, aucun entre 21:00 et 06:00, écart ≥ 90 min.
2. Avance de l'horloge de 06:00 à 21:00 par pas de 30 minutes en appelant le pulse : une mission de spawn n'apparaît qu'à ou après son créneau ; pendant 08:00 à 12:00 seuls des drops `desk_ok` ; max 6 missions de pulse.
3. Même créneau rejoué deux fois → une seule ligne `life_pulse_runs`.
4. Créer un `BizClient` prospect → une mission d'événement dans la même seconde. Créer un `BizTask` due dans 1 h → mission "Deadline". Créer un `life_goal` → 1 à 3 missions. Créer un `BizProject` → une proposition de heist, **aucune tâche créée** avant acceptation.
5. **Chaque** mission `proposed` ou `active` renvoie un blip dans `/api/lifesium/map`, avec `map_type`, couleur et glyphe ; les missions à lieu ont un `place_id` ou le blip "Choose a place".
6. Aucun envoi pendant les heures calmes ; les événements créés à 22:00 sont livrés à 06:00.
7. LLM coupé (clé invalide simulée) → le repli déterministe produit quand même des missions.
8. Enum de `type` : toute valeur hors enum est refusée.
9. Une clé inconnue dans `completes_when` ne valide jamais une mission.
Aussi `npm run lifesium:doctor` pour la prod : dernier pulse, présence (booléens, jamais les valeurs) des variables `CRON_SECRET`, clé Google, jeton Telegram, tables attendues, taille des files.
**Critère de sortie de P0** : l'auto-test passe, puis en vrai sur 24 heures `life_pulse_runs` contient au moins 30 lignes, 2 à 4 drops tombés à des heures distinctes, zéro envoi la nuit.

---

## P1. CAMPAGNE, CHAPITRES, HEISTS

Tables (migration `add-lifesium-campaign.js`) : `life_campaigns`, `life_chapters` (`campaign`, `index`, `key`, `name`, `start`, `end`, `status` `archived|active|locked`, `theme`, `boss`, `kpis` JSONB), `life_weekly_ops` (missions nommées de la semaine, 2 à 3), `life_heists` (`template_key`, `name`, `mode`, `approach` `smart|loud`, `client_id` nullable, `status`, `started_at`, `due_at`), `life_heist_stages` (`heist_id`, `stage` `scouting|approach|setups|finale`, `status`, `due_at`), et `BizTask.heist_stage_id` nullable. Seed depuis `lifesium-campaign.json` (`campaigns`, `chapters`, `weekly_ops`, `heists`).
- **Chapitre courant par la date** (Hardpoint du 1 au 30/11, Zero Hour du 1 au 31/12). Les chapitres 1 à 3 sont **archivés** : visibles dans `/archive` comme contexte, **aucun XP**, aucune preuve.
- **Missions hebdo nommées** : chaque dimanche le Strategist en propose 2 à 3 pour la semaine suivante ; les six premières semaines sont déjà dans `weekly_ops`. Gabriel valide ou modifie avant qu'elles deviennent `active`.
- **Heists** : Scouting, Approach (choix **Smart** ou **Loud** : Smart = plus de setups, rythme régulier, XP stable ; Loud = moins de setups, sprint, +25 % de gain mais chaleur +1 si échec), Setups (2 à 4 `BizTask` créées **après acceptation**), Finale (exécution datée puis bilan). Quatre gabarits : `the_company`, `leverage_first_build`, `client_14_days` (le processus La Forge Audit, Scope, Build, Ship en 14 jours, instancié pour chaque client : Jumlé, MGR26, tout nouveau), `nvy_engine`.
- **Indice de complétion de campagne** : principales 55 %, side 10 %, drills de maîtrise 10 %, drops aléatoires 5 %, maintenance 20 %. Affiché sur `/character` et `/archive`.
- **Checkpoints et Skip** : une mission de plus de 2 jours a des checkpoints ; elle peut être sautée sans médaille d'or et rejouée plus tard. Une série brisée ne remet jamais les chapitres à zéro.
- **Boss** : `The Silent Pipeline` (Hardpoint) apparaît quand une semaine finit sans conversation qualifiée ; `Zero Hour` (décembre) a pour barre de vie l'écart entre le plan et la preuve. Boss hebdomadaire du dimanche (LOT22 §8.3) conservé.
- **Title card de chapitre** au début de chaque chapitre : "CHAPTER 4 — HARDPOINT" en display dégradé.

## P2. MODES, STATS, MÉDAILLES, RECORDS

- **Trois modes** (`modes` du JSON) : Architect (bleu `#65B4D4`), Athlete (vert `#ABEDAB`), Vanguard (orange `#FFA357`). Sélecteur de mode dans le header (touches `A` `T` `V`), transition de 600 ms (désactivée par `prefers-reduced-motion`), accent de mode sur bordures et barres. Un seul portefeuille et un seul registre d'XP ; chaque mode a sa barre d'XP (dérivée du registre par domaine) et sa **capacité spéciale** (Lockdown, Overdrive, Red Line) : jauge chargée **uniquement** par des événements vérifiés, effet = +25 % d'XP sur un bloc, une fois par 24 h.
- Les modes **Gym, Work et Ride** de LOT22 deviennent les écrans d'activité de chaque mode (Work = Architect, Gym = Athlete, Ride = Athlete).
- **Huit stats** (`stats` du JSON) calculées sur 90 jours à partir du registre et des métriques, jamais saisies à la main : Endurance, Strength, Precision, Discipline, Vision, Volume, Calm, Flow. Cinq paliers de 20 % avec titres noirs-ops. Affichage `/character` avec delta 7 jours.
- **Médailles** : bronze 40 %, argent 70 %, or 100 % sur l'objectif de quota (DMs 100, reels 5, carrousels 2, tweets 10, tractions 50, deep work 4 h, nage 30 min). Le meilleur résultat est gardé, rejouable depuis `/archive`.
- **Records à battre** (`records` du JSON) : table `life_records` (clé, meilleur, date, valeur précédente) et `life_record_events` (append-only). Le brief de 06:00 affiche "Record to beat: 47 pull-ups (9 Nov)". Battre un record → overlay et XP, **seulement si la mesure est vérifiée**.
- **Rapport de mission** après chaque mission : trois lignes (what, why, next) + note de 1 à 5, style écran de fin de mission (objectifs qui se cochent, médaille). XP minuscule, une fois par jour, jamais bloquant.

## P3. ARGENT RÉEL, REPAS, AGENT ANALYSTE, HISTORIQUE

### P3-A. Trois monnaies, ne jamais les mélanger
- **XP** : progression, jamais dépensée, jamais décrémentée.
- **Points** : portefeuille de jeu dépensable (second registre append-only `life_wallet_events` avec trigger Postgres interdisant UPDATE et DELETE).
- **Argent réel** : solde bancaire, paiements clients, dépenses. **L'app ne déplace jamais d'argent.** Une mission n'invente jamais de cash : seul un paiement réel (Business OS ou Stripe) en crédite.

### P3-B. Tables
`life_bank_accounts` (`label`, `provider` `manual|gocardless`, `currency`, `external_id`, `active`), `life_bank_snapshots` (`account_id`, `day`, `balance_cents`, `capture_id`, `source`, `verified`, unique `(account_id, day)`), `life_expenses` (`amount_cents`, `currency`, `category`, `day`, `description`, `capture_id`, `source` `capture|manual|sync`, `impulsive`), `life_recurring` (`name`, `amount_cents`, `currency`, `cadence` `weekly|monthly|yearly|custom`, `next_due`, `category`, `essential`, `end_date`, `active`), `life_planned_expenses` (`name`, `amount_cents`, `currency`, `due_date`, `category`, `status` `planned|paid|skipped`, `capture_id`), `life_budget_rules` (`category`, `monthly_cap_cents`), `life_fx_rates` (`day`, `base`, `quote`, `rate`), `life_income_events` (lien vers `BizPayment`, `amount_cents`, `currency`, `evidence`, `verified`). Devise de base `EUR` (réglable), devises `EUR`, `USD`, `THB`, taux journaliers mis en cache (source gratuite à vérifier au build). Catégories et noms de dépenses récurrentes à demander dans `finance` du JSON : **les montants ne sont jamais devinés**, l'app les demande et marque la prévision "incomplète" tant qu'ils manquent.

### P3-C. Saisie, avec photos
- **Solde** : capture de l'écran bancaire (hebdo le lundi, plus à la demande) → la vision lit le montant → Gabriel confirme → snapshot `verified`. Sans capture : `verified = false`.
- **Dépenses** : chaque dépense passe par un reçu ou un écran avant d'être enregistrée ; la vision lit montant, commerçant, catégorie ; **Gabriel confirme toujours**. Dépense manuelle sans photo : enregistrée, non vérifiée, aucune récompense.
- **Dépenses futures** : récurrentes et ponctuelles, avec échéance. **Prévision de trésorerie à 90 jours** : solde converti en devise de base, moins récurrents et planifiés, plus revenus attendus (`BizPayment` attendu et retainers), avec point bas et jour où il arrive, runway en mois.
- **Safe to spend** = solde moins sorties prévues jusqu'à l'horizon (30 jours) moins réserve d'impôt moins coussin (1 mois). **La réserve d'impôt est fixée par Gabriel avec son comptable** ; vide, l'app affiche un avertissement et suppose 0. Aucun conseil fiscal ou juridique, jamais.
- **Banque réelle** (optionnelle) : GoCardless Bank Account Data derrière `GOCARDLESS_SECRET_ID` et `GOCARDLESS_SECRET_KEY` pour le compte français ; absent, état "Not connected", rien ne casse ; aucun identifiant bancaire en base. Stripe en lecture seule derrière `STRIPE_SECRET_KEY` pour les paiements clients ; absent, `BizPayment` reste manuel.

### P3-D. Quand une mission rapporte
`reward = { xp, points, cash? }` :
- XP et points viennent des tables et formules serveur (jamais du client).
- **Un projet client terminé** (finale du heist `client_14_days`, `leverage_first_build`) rapporte **de l'argent réel uniquement s'il existe un `BizPayment` lié à `paye`**. Formule existante : `xp = min(500, amount_cents / 1000)`, points = xp / 2, bonus de médaille de heist en plus. **Preuve exigée** : numéro de facture et soit une hausse du solde au snapshot suivant, soit un événement Stripe. Sans cela, `verified = false` et XP divisé par 2. Un paiement marqué payé sans preuve ne donne jamais le plein XP.
- Une mission peut rapporter XP seul, points seuls, ou XP et points ; une mission d'argent réel affiche en plus le montant encaissé.

### P3-E. Boutique : dépenser pour de vrai, à deux conditions
Récompenses (`rewards` du JSON, éditables dans Settings) avec `cost_points` **et** `cost_cents`. Le bouton **Buy** n'est actif que si : points suffisants, **safe to spend ≥ coût**, délai de récupération écoulé, pas en STAND DOWN. Au-dessus d'un seuil réglable, **24 heures de réflexion** (anti-impulsion, au service de l'objectif). L'achat : Gabriel **confirme explicitement**, l'app crée une dépense planifiée, débite les points (`life_wallet_events`), et demande le reçu ensuite pour fermer la boucle. Elle ne paie jamais. **Sauna 2 places en bois et bain froid** : déblocage du droit d'acheter (premier close outbound et 30 jours parfaits), pas du paiement ; ils débloquent ensuite `sauna_session` et `cold_plunge`. Récompenses incluses : dîner, demi-journée off, équipement, week-end sur l'île.

### P3-F. Demander des photos, tout le temps, sans devenir pénible
`capture_prompts` du JSON : balance et réveil 06:15, miroir le dimanche, petit-déjeuner, bureau, déjeuner, séance, dîner, écran de sommeil, **plus** chaque reçu, chaque paiement, chaque preuve de mission, chaque check-in. **Plafond de 8 demandes par jour**, une notification à la fois avec un bouton qui ouvre l'appareil photo, "Skip" toujours possible et **sans pénalité** (journalisé de façon informative). Images réduites à 1024 px avant envoi, détail bas pour les cas simples, plafond quotidien d'appels vision et plafond mensuel en dollars (agent `lifesium-vision`, budget total agentique ≤ 20 $/mois). **Confidentialité** : fichiers privés (livraison authentifiée), jamais publics ; pas d'analyse ni de conservation des autres personnes sur les photos ; EXIF supprimé sauf la position quand la mission l'exige.

### P3-G. Repas
Table `life_meals` (`capture_id`, `day`, `meal` `breakfast|lunch|dinner|snack`, `kcal_est`, `protein_g_est`, `clean` bool, `notes`). La vision **estime** (toujours libellé "estimate", fourchette, jamais un chiffre faussement précis). Comparaison avec le plan de sèche et de protéines que Gabriel renseigne (cible kcal et protéines dans Settings, pas devinée). Aucun conseil médical, aucun jeûne au-delà de 16 h, aucune restriction extrême ; en cas de déficit trop fort ou de perte trop rapide (plus de 1 % du poids par semaine), l'agent propose d'**ajuster la date** plutôt que de pousser.

### P3-H. L'agent analyste
Agent `lifesium-analyst` (`callLlm`, OpenAI, `prompts/lifesium/agents/analyst.md` à écrire sur le modèle du director, plus `player-profile.md`), personnage **The Analyst**. Il lit **tout** : tâches et retards, objectifs et trajectoires, habitudes et streaks, séances, poids et masse grasse, sommeil, repas, dépenses, trésorerie, revenus, pipeline, contenu publié, missions réussies et ratées. Trois rythmes :
- **Chaque nuit** (nightcap, 22 h) : un bilan court et 0 à 3 constats.
- **Chaque dimanche** : analyse approfondie (tendances 4 semaines, corrélations simples comme sommeil et deep work, repas et énergie, dépenses et heat, pipeline et humeur), alimente le rapport pour Mathieu et le bulletin.
- **À la demande** : "Ask the Analyst" dans la BRIEF (question libre, réponse **avec liens vers les preuves** : captures, lignes de registre, graphes).
Sorties dans `life_insights` (`kind`, `domain`, `claim`, `evidence` JSONB de références, `confidence`, `recommendation`, `state` `new|accepted|dismissed`). **Il ne fait que proposer** : toute action (créer une tâche, un objectif, une dépense planifiée, un heist) demande l'acceptation de Gabriel. Il ne conclut jamais sans preuve, nomme les données manquantes, et ses constats sur les repas, le poids et l'argent restent descriptifs et sans conseil médical ou financier.

### P3-I. Historique
`/history` : **frise unifiée** et filtrable (domaine, mode, personnage, période) : captures avec ce qu'elles ont validé, registre d'XP, portefeuille de points, missions réussies ou ratées, rapports de mission, records battus, repas, mesures corporelles, soldes, dépenses, paiements, insights. Tout est en ajout seul, rien ne s'efface. Export JSON et CSV. Les pages `/captures`, `/body`, `/finance` y renvoient. Frise par chapitre dans `/archive`.

## P4. RÈGLES DE VIE (le jeu s'adapte à sa vraie semaine)
1. **Top 3 avant midi** : le brief de 06:00 propose au plus 3 grosses missions avant 12:00, la plus facile d'abord, 3 à 4 heures de vraie production. Jamais plus.
2. **Jours de bureau** : `life_day_settings(day, day_type)` avec `free`, `office`, `travel`. Un jour de bureau se décide la veille (invite à 20:00) et réduit les quotas de moitié, déplace le protocole autour du 9-17 et active `cover_job_day`.
3. **Taxe du Builder** (règle `build_tax` du JSON) : l'XP du domaine `systems` est plafonnée à 15 % de l'XP de la semaine (plancher 150) tant qu'**aucune mission d'acquisition** n'a été complétée cette semaine. Quand le plafond est atteint, l'Operator le dit une fois, en une ligne ; c'est présenté comme une règle, jamais comme une punition. Gabriel l'a demandé : l'acquisition passe avant l'outillage.
4. **Voix informative** (règle `copy`) : messages système sans menace de perte ; les personnages peuvent être crus sur un comportement, jamais sur la personne.
5. **STAND DOWN** : bouton manuel ou score de surcharge ; désature l'interface, suspend les quotas du jour, lance un protocole de récupération, **aucune pénalité** au registre.
6. **Free Roam** : une habitude stable 90 jours arrête les micro-récompenses ; on garde le bulletin et les gros heists.
7. **Telegram** : `lib/lifesium/telegram.ts`, variables `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID` (messages vers son propre chat uniquement) pour le brief de 06:00, les appels, les streaks à risque, les expirations et les bounties. Respect des heures calmes (21:00 à 06:00). Sans variables, rien ne casse.
8. **Lecture pour les agents** : `GET /api/lifesium/brief` (jeton `LIFESIUM_API_TOKEN`, lecture seule) renvoie le brief du jour en JSON pour Hermes ou Friday. Aucune écriture par cette route.
9. **Habitudes et vérification** : les preuves à horaire (`rules.before_local`) sont contrôlées sur l'horloge serveur ; les compteurs sans preuve (eau, tweets, hypnose, liste No-Go) valent peu et restent `verified = false`, sans jamais pénaliser le registre.

## P5. ADN VISUEL APPLIQUÉ
- **Cartes de mission en affiche** (`poster-card`, ratio 3:4) : art généré (LOT22 §2), visage du donneur, titre en display italique, XP, pastille de type colorée comme sur la carte. Mission principale = bordure jaune, side = bleue, défi = violette, drop = rose.
- **Tuiles de personnages** dans le style des planches (nom condensé italique, icône, une ligne), réservé aux personnages.
- **Accent de mode** (bleu, vert, orange) sur bordures, barres de stats et jauges ; jamais de panneau entier coloré.
- **Title cards** de mission et de chapitre, écran de fin de mission avec médaille, overlay NEW RECORD, overlay STAND DOWN.
- **Carte** : style nuit Vice par défaut avec titre "PHUKET" en dégradé, légende façon "region guide", boussole.
- Typo : `--gta-display` (Anton) pour titres et chiffres héros, Geist pour le reste, mono pour les données. Corps 15 px minimum.

## Livraison et vérification
Phases P0 à P5, un commit par phase, `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` et `npm run lifesium:selftest` verts à chaque fois. Vérifier en plus :
1. P0 : voir "Critère de sortie". Carte Google avec clé : style nuit, trafic, blips colorés par type, légende, fiche, check-in, Discover ; sans clé : repli MapLibre sans erreur console.
2. P1 : chapitre courant correct selon la date, chapitres archivés sans XP, heist créé seulement après acceptation, `client_14_days` instancié pour un client.
3. P2 : stats recalculées depuis le registre (jamais saisies), médailles gardées au meilleur, record battu sans mesure vérifiée = aucun bonus.
4. P3 : un paiement `paye` sans preuve donne XP ÷ 2 et `verified = false` ; achat bloqué si safe to spend < coût ; prévision marquée "incomplète" tant qu'un montant manque ; aucune écriture d'argent réel par l'app ; photos privées ; plafonds vision respectés dans `agent_runs` ; `/history` complète et exportable.
5. P4 : Top 3 respecté, jour de bureau réduit les quotas, taxe du Builder levée par une mission d'acquisition, aucun message de menace, Telegram silencieux la nuit.
6. P5 : captures d'écran avant/après dans `design-reference/screenshots/`, aucun asset d'un jeu existant, textes ≥ 15 px.
7. `git status` : pas de `.env*`, pas de clé, pas de photo personnelle.

## Hors périmètre
Hermes Village, Friday vocal, stems audio adaptatifs, fiabilité d'équipage des alliés, GPS en arrière-plan écran verrouillé, OAuth Spotify ou Strava, achat déclenché par l'app, conseil fiscal, juridique ou médical, missions de recrutement par applications de rencontre (NVY).
