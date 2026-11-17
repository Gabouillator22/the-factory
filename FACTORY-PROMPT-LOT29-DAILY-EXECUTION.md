# LOT 29 — L.Y.F.E : la boucle quotidienne « Day executed »

## 0. Ce que ce LOT construit

Le cœur quotidien de l'app, sur le modèle de The 545 Method (the545method.com) : **un seul chiffre par jour** qui dit si Gabriel a exécuté, trois anneaux de progression, une matinée en étapes, cinq actions par jour planifiées la veille, une grille de preuves photo, un classement hebdomadaire, des haptiques et des rappels.

**On reprend les mécaniques et les patterns d'interaction, jamais la marque.** Aucun logo, texte, couleur de marque, photo ou fichier de 545 dans l'app. Les captures de `design-reference/545/` servent de référence de lecture uniquement et ne sont jamais servies ni importées.

**Exclu :** entraînement, nutrition, fonctions coach, chat d'équipe, pages créateurs. L.Y.F.E n'est pas une app de fitness.

Ce LOT s'appuie sur ce qui existe : la Game Bible (`migration/data/lifesium-bible.json`), les captures photo avec validation par l'agent vision, les missions, les habitudes, `awardXp`, la carte plein écran, le dock (`components/lyfe-dock.tsx`), l'OAuth Google Calendar (`lib/google-calendar.ts`) et les push (`lib/lifesium/push.ts`).

**Déjà livré, à utiliser, ne pas réécrire :**
- `lib/lifesium/day-executed.ts` (testé par `npm run test:day`) : `dayExecuted`, `programDay`, `programAverage`, `tierFor`, `countingStreak`.
- `lib/client/haptics.ts` : `haptic('tick' | 'done' | 'day')`.

Règles inchangées :
- UI en anglais.
- Migrations : script idempotent `migration/*.js` via `_db.js`, puis schéma Prisma à la main, puis `npx prisma generate`. Jamais `db push` ni `migrate`.
- Chaque nouvelle table `life_*` est ajoutée dans `db/factory-tables.json`, sinon `npm run db:check-boundary` échoue.
- Zéro `nerve_*`.
- Le client n'envoie jamais un pourcentage, un score, des points ni une date de validation : le serveur calcule tout.
- `npm run predeploy` vert avant chaque push.
- Aucun secret lu ni affiché.

## 1. Mécaniques relevées sur 545 (captures du 18/11/2026)

| Mécanique 545 | Ce qu'on voit | Adaptation L.Y.F.E |
|---|---|---|
| **Five goals** fixés une fois pour 90 ou 180 jours | « One direction » : qui tu deviens, à quoi tu ressembles, comment tu penses | Les **5 campagnes de la Bible** (EMPIRE, ICON, OLYMPIAN, MERCENARY, IRON DISCIPLINE). Gabriel écrit **une phrase par campagne**, sa direction. Elle s'affiche chaque matin. |
| **Program** de 90 ou 180 jours, « Day 1 is tomorrow » | Cartes d'option avec la date de fin calculée (« Ends Feb 11, 2027 »), puis Next | Programme par défaut **aligné sur la saison en cours** (S1 : 17/11 au 31/12, 45 jours). Choix 90 / 180 proposé. Affichage « Day 2 of 45 ». |
| **Four steps** chaque matin, un seul « has to hurt », un « why » sous chaque étape | Feuille « Morning · Same four, every morning », barre « 4 of 4 », lignes icône + nom + why, coche ronde, bouton **« Next: Today's 5 → »** | Étapes du **protocole du matin** de la Bible (mirror, bed, scale, first light, workspace), ordre et nombre modifiables, **une étape marquée « the hard one »**. Le why est écrit par Gabriel ; sinon la ligne affiche « Add a why ». |
| **Today's 5**, biggest first, planifiées la veille | Feuille avec onglets Today / Tomorrow, lignes numérotées 1 à 5, étiquette **BIGGEST** sur la 1, « Set as Google Calendar », **Save my five** | Pareil. Sources possibles d'une action : texte libre, une mission de L.Y.F.E (The Call, une mission d'atlas) ou un événement Google Calendar (« Add to Today's 5 »). |
| **Day executed** : un seul pourcentage | « 100 % » géant, « EXECUTION · DAY 12 OF 180 », **« Program average so far »** avec un tier (« Elite ») | `dayExecuted` : chaque partie (goals, morning, five) pèse **un tiers**. La journée **compte** seulement si les trois sont à 100 %. Moyenne de programme et tier via `programAverage` et `tierFor` (seuils réglables). |
| **Trois anneaux concentriques** | Extérieur : Today's 5 (« 5/5 tasks ») ; milieu : Morning (« 4/4 habits ») ; intérieur : Program (« 12/180 days ») ; un glyphe en tête de chaque anneau (→, », ↑) | Composant `ExecutionRings` (section 4). Palette L.Y.F.E, pas celle de 545. |
| **Streak** | Pastille flamme « 18 » en haut à droite | `countingStreak` : jours qui **comptent** d'affilée. Un jour pas encore fini ne casse rien. |
| **Semaine** | Bande dimanche à samedi, jour sélectionné plein | Pareil. Un point sous chaque jour qui a compté ; un tap ouvre le score de ce jour. |
| **Timeline du jour** | « Today · 1 left » : Morning 5:45, « 4 of 4 habits · Done », puis « Today's 5 · All 5 done » ; un tap ouvre l'étape **en place** (feuille du bas) | Timeline : Morning → Today's 5 → The Call (missions) → Side quest de 12:00 → Day close de 20:30. |
| **Daily proof** | « One photo a day fills your grid » : grille de cases, les jours remplis en couleur | Une capture par jour marquée **Today's proof** (capture existante, validée par l'agent vision). Grille = jours du programme ; un tap ouvre la photo. |
| **Leaderboard** hebdo, remise à zéro le dimanche | Rang, avatar, flamme et streak, variation de rang ▲2 ▼18, %, bandeau « 1st · 2 pts ahead of Ali · 1 day left » | Classement contre les **rivaux** de la Bible. **The Old Self = la moyenne de Gabriel la semaine précédente** (vraie donnée). The Market et The Environment gardent leur score actuel du moteur de rivaux. |
| **Stories** d'équipe | Avatars cerclés d'un anneau quand la personne a posté aujourd'hui | Rangée du **cast** : anneau = message non lu du jour. Un tap ouvre le message. C'est l'inbox des personnages : le chat n'est pas un onglet. |
| **Rise** : alarme sur ta chanson, « Slide to open » | Écran d'alarme 5:45 | Une PWA **ne peut pas** déclencher d'alarme ni lire de son à une heure fixe. Remplacement : push à l'heure de réveil, et entre 05:30 et 07:00 l'app s'ouvre **directement sur la feuille Morning** avec un bouton vers la playlist Spotify. |
| **Screen Time** jusqu'à la fin de la matinée | Icônes verrouillées | Impossible depuis le web. Remplacement : une carte, montrée une fois, qui explique comment régler Downtime d'iOS jusqu'à 07:00 (réglage manuel par Gabriel). Ne rien promettre de plus. |
| **Haptics and reminders** | « A nudge at your morning time » | `haptic()` sur chaque coche et sur le jour à 100 %. Les rappels de la Bible (réveil, plan du soir à 20:30) passent par les push existants. |
| **Coach IA** « Plan my day » | « Morning at 5:45. Then your five, biggest first. » | Alfred, avec dans son contexte les 5 directions, la matinée, Today's 5 et l'agenda. Il **propose** demain ; **« Use this »** remplit l'onglet Tomorrow. Rien n'est enregistré sans tap de Gabriel. |
| **Google Calendar** | « Added to Today's 5 » | Lister les événements du jour (OAuth existant) avec « Add to Today's 5 ». |
| **Desktop** | Barre latérale, carte des anneaux, colonne Today's 5 | Mise en page desktop (section 4). |
| **Onboarding** | Barre segmentée en haut, une question par écran, cartes d'option, bouton Next | Section 5. |

## 2. Règles de score (serveur uniquement)

- **Goals** (1 item) : « I read my five ». Un tap sur la carte des 5 directions en tête de la feuille Morning.
- **Morning** (N items) : les étapes actives du jour. Une étape liée à une habitude existante (par exemple `morning_protocol`) crée aussi le log d'habitude via la route existante.
- **Five** (1 à 5 items) : la liste du jour. Une liste vide fait que la journée **ne compte pas** (`dayExecuted` le garantit).
- **Day executed** = `dayExecuted(...)`, recalculé à chaque coche, et **figé à la clôture de 04:00** (scheduler existant, idempotent par jour).
- **Programme** : `programDay`, `programAverage` (un jour sans donnée compte 0), `tierFor`.
- **Streak** : `countingStreak`.
- **Branchement Game Bible** (à écrire dans `DECISIONS.md`) :
  - une journée qui compte **et** dont toutes les habitudes `core` sont faites est un **Perfect Day** : +100, Heat −1 et multiplicateur de série selon la Bible ;
  - une journée qui ne compte pas à la clôture vaut **Heat +1** (« missed core day ») ;
  - **Morning streak** de la Bible = partie Morning complète avant 07:00.
- Points : chaque étape et chaque action rapportent selon la table `earn_daily` de la Bible quand une ligne correspond, sinon rien. Le pourcentage est un **tableau de bord**, pas une monnaie.
- **Garde de ton** : aucun texte ne dit « you failed », « don't break your streak », « last chance ». Ton informatif : « 2 of 5 left. Day closes at 04:00. »

## 3. Données (migration `migration/add-lyfe-daily-execution.js`)

- `life_programs` : `id`, `start_day` DATE, `length_days` INT, `status` (`active|done`), `created_at`. Un seul programme `active`.
- `life_directions` : `campaign_key` (PK, FK logique vers `life_campaigns`), `line` TEXT (max 140), `updated_at`.
- `life_morning_steps` : `id`, `label`, `why` TEXT null, `hard` BOOL, `icon` TEXT, `habit_id` null, `sort`, `active`.
- `life_morning_logs` : `day` DATE, `step_id`, `done_at`, unique `(day, step_id)`.
- `life_day_plans` : `day` DATE PK, `goals_read_at` null, `planned_at` null.
- `life_day_actions` : `id`, `day`, `position` (1 à 5), `title`, `source` (`manual|mission|calendar`), `ref_id` null, `done_at` null. Unique `(day, position)`, 5 au maximum par jour (contrôle serveur).
- `life_day_scores` (reprend LOT25 P1-B s'il existe, sinon créer) : `day` PK, `pct`, `parts` JSON, `counts` BOOL, `closed_at` null.
- `life_captures` : ajouter `daily_proof` BOOL. Index unique partiel : une preuve par jour (Bangkok).
- Seed : protocole du matin de la Bible (mirror, bed, scale, first light, workspace), `why` à null, `hard` à false (Gabriel choisit), et un programme aligné sur S1.

## 4. Écrans et composants

### Today (remplace l'écran actuel, mobile d'abord)
De haut en bas :
1. **Tête** : date (« Wed, Nov 18 »), pastille flamme et streak, avatar vers Me. **Pas de bloc météo** : au plus une puce discrète.
2. **Bloc exécution** : « EXECUTION · DAY 2 OF 45 », pourcentage géant (chiffres tabulaires, graisse légère), puis « Program average so far » avec le tier.
   - À gauche, `ExecutionRings`.
   - À droite, trois lignes : « Today's 5 · 3/5 tasks » (couleur de l'anneau extérieur), « Morning · 4/5 steps », « Program · 2/45 days ».
3. **This week** : bande de 7 jours avec lien « Calendar ».
4. **Today** : la timeline avec le compteur « N left ». Chaque ligne ouvre sa feuille en place.
5. **Proof** : la grille du programme.
6. **Rivals** : le classement hebdo.
7. **Graphiques** : pourcentage quotidien du programme (barres fines, moyenne mobile sur 7 jours) et XP sur 30 jours (graphique existant). Pas de bloc Business ni Content sur Today.

### `ExecutionRings`
- SVG, trois arcs concentriques, extrémités arrondies, piste à 15 % d'opacité, épaisseurs 16 / 14 / 12 px à 390 px.
- Couleurs L.Y.F.E (pas celles de 545) : Today's 5 = or `#FCB131`, Morning = violet `#B36BFF`, Program = bleu `#65B4D4`.
- Un glyphe lucide dans une pastille en tête de chaque anneau : `ArrowRight`, `ChevronsRight`, `ArrowUp`.
- Animation `stroke-dashoffset` de 900 ms en ease-out au chargement et à chaque changement. `prefers-reduced-motion` : aucune animation.
- Quand les trois anneaux sont pleins : `haptic('day')`, plus la célébration plein écran de LOT26 M4.
- Accessibilité : `role="img"` et un `aria-label` du type « Day executed 80 percent: five 3 of 5, morning 4 of 5, program day 2 of 45 ».

### Feuilles du bas (bottom sheets, une seule ouverte à la fois)
- **Morning** :
  - en tête, la carte des 5 directions avec le bouton « I read my five » ;
  - puis la barre « 4 of 5 » et les étapes (tuile icône, nom, why ou « Add a why », coche ronde) ; l'étape « hard » porte un badge ;
  - en bas, le bouton **« Next: Today's 5 → »** qui enchaîne sur la feuille suivante.
- **Today's 5** :
  - onglets Today / Tomorrow, lignes 1 à 5 réordonnables par glisser, étiquette BIGGEST sur la 1 ;
  - ajout depuis texte, mission ou agenda ; bouton **Save my five** ;
  - après 20:00, la feuille s'ouvre sur Tomorrow.
- **Proof** : prise de photo via le flux de capture existant, cochée Today's proof.
- Chaque coche :
  - mise à jour optimiste, puis confirmation serveur ; en cas d'échec, retour arrière avec le message « Not saved. Tap again. » ;
  - `haptic('tick')` sur une coche, `haptic('done')` quand une partie atteint 100 %.

### Desktop (≥ 1024 px)
Sidebar existante. Contenu en deux colonnes : à gauche la carte des anneaux et la timeline, à droite Today's 5 et Proof. Même données, même endpoint.

### Images
- Tuiles d'icônes (lucide) pour les étapes et les actions, jamais de visages.
- Portraits du cast **en rectangle arrondi** (rayon 14 px, `object-position: 50% 20%`), plus de cercles à 44 px. Le ring de story s'affiche autour du rectangle.

## 5. Onboarding (une fois, puis modifiable dans Settings)

Barre segmentée en haut, une question par écran, bouton Next :
1. Longueur du programme : saison en cours (date de fin affichée), 90 jours ou 180 jours. Le jour 1 est demain, sauf pour l'option saison.
2. Une phrase de direction par campagne (5 écrans courts, chacun passable). Exemple d'invite : « EMPIRE: who are you becoming? ».
3. Les étapes du matin : ordre, étape « hard », why.
4. Heure de réveil (par défaut 06:00, d'après la Bible).
5. Autorisation des notifications (explique que l'app doit être installée sur l'écran d'accueil sous iOS).
6. Carte Screen Time (facultative).

## 6. API (toutes en `dynamic = "force-dynamic"`)

- `GET /api/lifesium/day?date=YYYY-MM-DD` retourne tout ce qu'il faut à Today en **un seul appel** :
  - `{ program:{day,total,average,tier}, pct, counts, parts, streak }` ;
  - `directions[]`, `goalsRead`, `morning[]`, `five[]` ;
  - `week[{day,pct,counts}]`, `proof[{day,captureId}]`, `rivals[]`.
- `POST /api/lifesium/day/goals-read` ;
- `POST /api/lifesium/day/morning/:stepId` (bascule) ;
- `PUT /api/lifesium/day/five` (`{date, items}`, 5 au maximum) ;
- `POST /api/lifesium/day/five/:id` (bascule) ;
- `POST /api/lifesium/day/proof` (`{captureId}`).
- Toutes ces routes renvoient le jour recalculé, pour que l'UI n'ait pas à refaire d'appel.
- Le jour courant est calculé côté serveur dans le fuseau `Asia/Bangkok`. Une date future refuse les coches (400).

## 7. Notifications

Via les push existants, dédoublonnés et silencieux entre 21:00 et 06:00 sauf le réveil :
- **Réveil** (heure choisie) : « Morning is open. 5 steps. » Ouvre la feuille Morning.
- **20:30** : « Plan tomorrow's five. » Ouvre l'onglet Tomorrow.
- **18:00** : « 2 of 5 left. » Seulement s'il reste des actions.

Les messages du cast arrivent en notification ; un tap ouvre le message (stories).

## 8. Tests

1. `npm run test:day` vert ; ajouter les cas des routes, sur une base de test ou en mocks.
2. Le serveur refuse un pourcentage, des points ou une date de validation envoyés par le client (400).
3. Six actions = 400. Une coche dans le futur = 400.
4. Clôture de 04:00 idempotente : relancée deux fois, un seul score figé, un seul Heat, un seul bonus de Perfect Day.
5. Une seule preuve par jour.
6. Garde de ton (expressions bannies) sur toutes les chaînes et notifications ajoutées.
7. `db:check-boundary`, `tsc`, `npm run predeploy` verts.
8. Captures à 390 px et 1440 px de Today, des feuilles Morning et Today's 5, et de l'onboarding, dans `design-reference/screenshots/`. Pas de débordement horizontal à 390 px.

## 9. Définition de « fini »

Sur iPhone (app installée) :
- le réveil arrive ;
- la feuille Morning s'ouvre, Gabriel coche ses étapes avec un retour haptique, enchaîne sur Today's 5, et l'anneau extérieur se remplit au fil de la journée ;
- à 100 %, la célébration se lance ;
- à 20:30, il planifie demain ;
- le lendemain, le streak et la semaine sont à jour, et la grille de preuves s'est remplie d'une case.

Tout tourne sur un seul endpoint rapide : moins de 800 ms côté serveur pour `GET /api/lifesium/day`.

## Hors périmètre

Entraînement, nutrition, chat d'équipe, fonctions coach, abonnement, alarme native, verrouillage d'apps (impossibles en PWA, voir section 1).
