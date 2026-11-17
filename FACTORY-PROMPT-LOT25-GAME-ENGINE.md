# LOT 25 — L.Y.F.E : le moteur de jeu (points, streaks, boutique, campagnes parallèles)

## 0. Pourquoi ce LOT

Gabriel veut une vie entièrement gamifiée avec **un vrai système de dopamine** : des actions qui rapportent des points tout de suite, des séries qu'on a envie de garder, une boutique où l'on dépense ses points pour se faire plaisir sans culpabilité, des niveaux qui montent, et des **campagnes parallèles** (Icon, Olympian, Empire) qui donnent un sens à tout. Le moteur actuel est minimal (`lib/lifesium/xp-engine.ts` fait 28 lignes). Ce LOT construit le moteur, pas de nouvelle fonctionnalité de contenu.

**Fichier de configuration fourni : `migration/data/lifesium-engine.json` (v1).** Tous les chiffres y sont. **Ne rien coder en dur, ne rien deviner** : les valeurs marquées `confirm` ou `null` sont demandées à Gabriel dans l'app.

### Décisions de Gabriel (17/11/2026)
- **Olympian** : 82 kg à 8 % de masse grasse, échéance février 2027 (fixée au 28/02, à confirmer). Poids de départ **89,5 kg** le 17/11. Remplace l'objectif d'août (90 kg, 10 %), déjà dépassé. Ligne : 86,3 kg au 31/12, 84,0 au 31/01, 82,0 au 28/02 (environ 0,51 kg par semaine). Masse grasse de départ **inconnue** : mesure demandée dans l'app, aucune trajectoire de masse grasse avant la première mesure.
- **Icon** : campagne réseaux sociaux uniquement (100 000 abonnés Instagram et 100 000 par mois de revenu Instagram).
- **Empire** : campagne d'argent (1 M par an de chiffre d'affaires). C'est une campagne séparée d'Icon.
- Vocabulaire : **Operation** = l'axe du temps existant (Blackwater, Leverage, chapitres). **Campaign** = piste parallèle (Icon, Olympian, Empire). Les missions et les habitudes peuvent appartenir à une campagne, à aucune, jamais à deux.

### Faits vérifiés dans le repo (ne pas refaire, ne pas contredire)
1. `lib/lifesium/xp-engine.ts` : `awardXp` est le **seul** écrivain d'XP et de points, idempotent par `(sourceType, sourceId)`, refuse toute valeur négative. `ranks.ts` : `xpToNext(level) = round(100 * level^1.3)`. **Cette courbe reste.** Avec les 20 habitudes quotidiennes, un jour parfait rapporte **401 XP et 201 points** (niveau 10 vers 7 700 XP, niveau 20 vers 40 000).
2. `lib/lifesium/streaks.ts` : séries **par habitude** uniquement. Pas de série de jours parfaits (`perfect_days_streak` existe comme métrique d'objectif sans support).
3. `migration/data/lifesium-campaign.json` contient déjà : `rules.build_tax` (plafond hebdomadaire d'XP du domaine `systems` tant qu'aucune mission d'acquisition n'est faite), `modes` (Architect, Athlete, Vanguard, capacités +25 %), `stats`, `records`, `medals`, `day_types` (`free`, `office`, `travel` avec `quota_scale`), `stand_down` (aucune pénalité), `rewards` (dîner 300, demi-journée 800, équipement 600, week-end île 2 500, sauna et bain froid par déblocage) et **`copy.banned` : "you will lose", "last chance", "don't break your streak"**. **Aucun texte de l'interface ne doit utiliser la peur de perdre.** Ton informatif seulement.
4. **Aucune table de portefeuille ni de boutique** dans `prisma/schema.prisma` (LOT22 et LOT23 citent `life_wallet_events` et `rewards`, mais rien n'est construit). Vérifier avant d'écrire : `grep -rn "life_wallet_events\|life_shop" prisma migration lib app`.
5. `life_goals` n'a ni échéance, ni valeur de départ, ni lien de campagne. Les objectifs `weight_kg` (90) et `body_fat_pct` (10) sont périmés.
6. `life_habits` n'a pas de `key` côté base pour les règles de cycle de vie : utiliser `rules` (JSON) et la clé du contenu.

### Règles et invariants (inchangés, à respecter partout)
UI en anglais. Migrations : script idempotent dans `migration/` via `migration/_db.js`, **puis** schéma Prisma à la main, **puis** `npx prisma generate` ; jamais `prisma db push` ni `migrate`. Zéro `nerve_*`. `npm run db:check-boundary` avant et après chaque phase. `callLlm` pour tout texte généré. Rien ne casse sans clé. Aucun secret en dur ni dans un log. Aucun script de migration ne doit avaler ses erreurs (`process.exit(0)` dans `finally` interdit). **Le client n'envoie jamais** `xp`, `points`, `verified`, `day`, `taken_at`, `cash`. Aucun tirage aléatoire côté client. **L'app ne paie, ne vire et ne déplace jamais d'argent.** Aucune suggestion de l'IA n'est exécutée sans confirmation de Gabriel. Chaque décision de conception va dans `DECISIONS.md`. Fin de chaque phase : `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, l'auto-test existant étendu (voir `package.json`), commit.

## P0. Simulateur d'économie (avant tout le reste)

`scripts/lyfe-economy-sim.ts` : joue **90 jours** avec `lifesium-engine.json` et les vraies valeurs des 20 habitudes (`lifesium-content.json`), sous **trois profils** : *disciplined* (95 % des habitudes, 4 jours sur 5 d'acquisition), *average* (75 %, un jour sur 2), *rough* (40 % avec une semaine à zéro). Tirages aléatoires avec graine fixe. Le joueur simulé dépense selon une règle simple : achète l'article épinglé dès qu'il est abordable, sinon le moins cher du palier supérieur.

Sorties dans `review/economy-sim.md` : niveau atteint à J30, J60, J90 ; points gagnés et dépensés par semaine ; **ratio dépensé/gagné** ; stock moyen de points ; nombre de repas triche, spa, boucliers achetés ; part des jours en Chain et en Perfect ; effet du plafond mou.

**Critères d'acceptation** (ajuster le JSON, pas le code, jusqu'à ce qu'ils tiennent) :
- *disciplined* : niveau 10 entre J30 et J45 ; ratio dépensé/gagné entre 0,5 et 0,85 ; au moins un repas triche par semaine abordable ; le week-end île atteignable en moins de 6 semaines ;
- *average* : niveau 10 entre J50 et J75 ; au moins un repas triche toutes les deux semaines ;
- *rough* : jamais de stock supérieur à 3 000 points ; pas d'achat de palier hebdomadaire sans une vraie semaine de jeu ;
- aucune dérive exponentielle du stock sur 90 jours.
Documenter dans `DECISIONS.md` chaque ajustement et pourquoi. **Livrer le simulateur et ses résultats avant de passer à P1.** Si les critères ne tiennent pas après trois itérations, s'arrêter et poser la question à Gabriel avec les chiffres.

## P1. Moteur de récompense, score du jour, séries

### P1-A. `lib/lifesium/engine.ts`
`computeReward(input)` est le **seul** calculateur. Il ne remplace pas `awardXp` : il l'appelle. Ordre fixe des multiplicateurs (`economy.order_of_multipliers`) : base, cycle de vie (P5), preuve, capacité de mode (existant), taxe du Builder (existant), série, retour, critique (P3), plafond mou, arrondi. Les **points** et l'**XP** ont chacun leur propre traitement (la série et le cycle de vie ne touchent que les points des habitudes). Chaque événement enregistre son **détail** dans une nouvelle colonne `life_xp_events.breakdown` (JSON) pour que l'UI réponde à "pourquoi 37 points ?" d'un tap.
Preuves : multiplicateur par `proof` selon `economy.proof_multiplier` ; plafond de 40 points par jour sur les déclarations sans preuve. Plafond mou quotidien : au-delà de 450 points ou 900 XP, ×0,25 avec message informatif.
Les gains non liés à une action (bonus du jour parfait, chaîne du matin, jalons, coffre, passage de niveau, drops) passent aussi par `awardXp`, avec des `sourceType` dédiés (`perfect_day`, `morning_chain`, `milestone`, `chest`, `level_up`) et un `sourceId` stable (le jour ou la clé du jalon) pour rester idempotents.

### P1-B. Score du jour
Table `life_day_scores` : `day` (clé), `scope_total`, `scope_done`, `pct`, `grade` (S A B C D ou `null`), `chain` bool, `perfect` bool, `morning_chain` bool, `points_earned`, `xp_earned`, `day_type`, `stand_down` bool, `shielded` bool, `damaged` bool, `chest_opened` bool, `closed_at`.
- **Périmètre** : habitudes quotidiennes actives, mises à l'échelle par `rules.day_types.quota_scale` du jour. Un jour STAND DOWN n'est pas noté et **gèle** toutes les séries.
- **Recalcul en direct** à chaque validation d'habitude (la dernière validation déclenche le bonus de jour parfait immédiatement, effet de récompense instantané) et **clôture** à 04:00 heure locale (via `scripts/scheduler.js`, idempotente) qui fixe la note, applique bouclier et grâce, ouvre le coffre si éligible.
- **Note S** : jour parfait **et** cible d'acquisition atteinte (`day_score.acquisition_target`).
- Chaîne du matin : habitudes de `day_score.morning_chain` validées avant 09:00.

### P1-C. Séries
Table `life_streaks` : `scope` (`chain|perfect|habit`), `habit_key` nullable, `current`, `best`, `last_day`, `damaged` bool, `grace_used_days` (JSON), `shields` int. `computeStreak` par habitude reste, la logique de série globale s'appuie sur `life_day_scores`.
- **Chain** : jour avec au moins 80 % du périmètre. **Perfect** : 100 %.
- **Grâce** : un jour manqué par fenêtre glissante de 7 jours ne casse pas la Chain ; la série passe en `damaged`, une mission de réparation de 20 points apparaît.
- **Bouclier** : un gagné tous les 7 jours parfaits, **2 maximum**, appliqué automatiquement à la clôture si la grâce est épuisée.
- **Retour** : premier jour après une pause d'au moins 2 jours, ×1,5 sur tous les points.
- **Multiplicateur de série** : +2 % par jour après le 2e, plafond ×1,25, sur les points d'habitude uniquement.
- **Jalons** (`streaks.milestones`) : versés une seule fois par `awardXp` (`sourceType: milestone`). Le jalon "Clean week" (7 jours de `diet_100`) paie le repas triche : c'est le mécanisme central de la **consommation sans culpabilité**.
- Brancher `perfect_days_streak` des objectifs sur la nouvelle série.
- Rappel du soir (19:30, une seule fois, seulement si la série dépasse 5 jours) : texte **informatif** type "2 anchors open. Day closes at 04:00." **Respecter `copy.banned`.** Ajouter un test qui échoue si un texte de l'interface ou une notification contient l'une des expressions bannies.

## P2. Portefeuille et boutique

### P2-A. Données
Migration `migration/add-lyfe-wallet-shop.js` :
- `life_wallet_events` : `id`, `kind` (`spend|refund|reserve|release`), `points` (signé), `ref_type`, `ref_id`, `note`, `created_at`. Les gains restent dans `life_xp_events` : **solde = somme des points gagnés + somme des événements de portefeuille**. `life_character.total_points` reste le total gagné à vie.
- `life_shop_items` : `key` unique, `name`, `tier` (`pocket|weekly|monthly|legendary|powerup`), `cost_points`, `cost_cents` null, `real_world`, `cooldown_days`, `weekly_limit`, `daily_limit`, `escalation` (JSON), `blocked_when` (JSON), `unlock` (texte et condition évaluable), `max_held`, `inventory` bool, `active`, `sort`. **Semée depuis `lifesium-engine.json` (`shop.items`)** ; les `rewards` de `lifesium-campaign.json` y sont fusionnés (même clés ou noms), le fichier devient la source unique.
- `life_purchases` : `id`, `item_key`, `price_points` (prix réellement payé, escalade comprise), `cost_cents` null, `status` (`reflecting|reserved|used|expired|refunded|cancelled`), `reflect_until`, `expires_at`, `used_at`, `capture_id`, `created_at`.
- `life_inventory` : `item_key`, `qty` (boucliers, rerolls, cartes bonus).
- Solde d'ouverture : tous les points déjà gagnés (pas de remise à zéro), **affiché à Gabriel au premier lancement** avec le choix de repartir de zéro.

### P2-B. Règles d'achat (`lib/lifesium/shop.ts`)
Prix serveur uniquement. **Escalade par fréquence** : `escalation.multipliers` indexés sur le nombre d'achats de l'article dans la fenêtre glissante (repas triche : 200, puis 300, puis 500 dans les 7 jours). `blocked_when` évalué sur les campagnes (repas triche bloqué à 10 jours ou moins de l'échéance Olympian, message informatif). `cooldown_days`, limites quotidiennes et hebdomadaires, `max_held`, déblocages (`unlock`) et STAND DOWN (achat désactivé, comme LOT23).
Flux : **Buy** → si le prix atteint 500 points ou plus : **24 h de réflexion** (statut `reflecting`, points réservés) → **confirmation explicite** → `reserved` (points débités, fenêtre de 72 h) → **Mark as used** (preuve optionnelle) → `used`. **Non utilisé à l'expiration : remboursement intégral** (`expired`), sans pénalité. Pour un article `real_world`, l'app **demande le montant** à l'achat et crée une dépense planifiée (`life_planned_expenses` de LOT23) ; elle ne paie jamais. Si `cost_cents` est renseigné, la règle LOT23 s'applique en plus : **safe to spend ≥ coût**.
Les objets de puissance (bouclier, reroll) vont dans `life_inventory` à l'achat.
Aucune transaction de points sans ligne de portefeuille ; achat idempotent (clé d'idempotence côté serveur) ; deux onglets ne peuvent pas dépenser deux fois.

### P2-C. UI de la boutique (mobile-first)
Route `/shop`, aussi accessible depuis Today. Fond noir Skynet, bordures GTA. Par palier : cartes avec prix, état (abordable, "N points restants", en cooldown, bloqué avec la raison, en réflexion). **Un article épinglé** (réglage `shop_pin`) : une barre "Next reward : 180 points to the spa day" toujours visible sur Today. Rituel d'achat en 2 écrans maximum. Historique des achats et de l'utilisation. Ton informatif.

## P3. Récompenses variables

Module `lib/lifesium/rolls.ts`, **tirages côté serveur, avec graine stockée** dans `life_rolls` (`id`, `kind` `crit|chest|drop`, `source_type`, `source_id`, `seed`, `result` JSON, `created_at`, unique `(kind, source_type, source_id)`), **idempotents** : recharger la page ne relance rien. Principes (`variable_rewards.principles`) : la base est toujours déterministe ; les probabilités sont **affichées dans Settings** ; on n'achète jamais rien avec un tirage.
- **Critique** : 10 %, ×2, bonus plafonné à 50 points, sur les actions vérifiées seulement.
- **Coffre du jour** : s'ouvre à la clôture pour une note A ou mieux, ou un jour parfait. Table `variable_rewards.daily_chest`, espérance 65 points. Animation d'ouverture, une seule fois par jour.
- **Drops** : 5 % par action vérifiée (reroll, bouclier, carte bonus).
- **Passage de niveau** : événement, pas un chiffre. Lump de 25 points par niveau, un coffre, un déblocage ou un titre ; carte-titre tous les 5 niveaux (rangs existants de `ranks.ts`).
Test : même `source_id` rejoué = même résultat ; distribution du coffre sur 10 000 tirages simulés dans la tolérance de l'espérance annoncée.

## P4. Campagnes parallèles

### P4-A. Données
Migration `migration/add-lyfe-tracks.js` :
- `life_tracks` : `key` unique (`icon|olympian|empire`), `name`, `tagline`, `boss`, `mode`, `color`, `start_day`, `deadline`, `deadline_confirm` bool, `status`, `sort`. **Semée depuis `lifesium-engine.json` (`tracks`).**
- `life_goals` : ajouter `track_key`, `deadline` (DATE), `start_value` (FLOAT), `start_day` (DATE), `confirm` bool. Appliquer `goal_patches` : poids 82 kg et masse grasse 8 % rattachés à Olympian ; **retirer l'ancienne cible de 90 kg et 10 %**. Ajouter les objectifs `ig_followers`, `ig_revenue_cents_month`, `revenue_cents_year` du JSON.
- `life_track_readings` : `id`, `track_key`, `metric`, `day`, `value`, `source` (`capture|manual|sync`), `capture_id`, `verified`, unique `(metric, day)`. **Source de vérité des courbes** (poids de la balance, abonnés, revenu).
- Ajouter `track_key` (nullable) à `life_missions` et `life_story_missions` ; pour `life_habits`, stocker `track_key` dans `rules`. Une mission avec échéance utilise `expires_at` existant et un nouveau drapeau `quest` bool.
- Appliquer `chapter_patches` (KPI de Zero Hour : "86.3 kg or lower on the Olympian line, body fat measured") et `quests_seed` (`thai_license`, `job_hunt` : **échéances et étapes demandées dans l'app, jamais inventées**).
- Les **habitudes déjà marquées en `leading_habits`** alimentent la progression de leur campagne.

### P4-B. Progression et trajectoire
`lib/lifesium/tracks.ts` : pour chaque campagne, valeur actuelle (dernière lecture vérifiée), départ, cible, pourcentage, **écart à la ligne** (en avance, sur la ligne, en retard), jours restants. Olympian : ligne linéaire entre le départ (89,5 kg au 17/11) et la cible, avec les points de contrôle du JSON ; règle de sécurité (perte supérieure à 1 % du poids par semaine pendant deux semaines : l'analyste propose de **déplacer la date**, jamais de durcir). Pas de trajectoire de masse grasse sans première mesure. Icon : abonnés et revenu mensuel Instagram par lecture hebdomadaire (capture d'écran du profil lue par la vision, ou saisie). Empire : revenu annuel depuis `BizPayment` payé avec preuve (règle P3-D de LOT23 inchangée), clients clos en outbound, MRR.
Le **Top 3 du jour** pioche dans les campagnes selon l'échéance la plus proche et l'écart le plus grand (règles `top3` existantes).
**Règle d'or** : les points récompensent les **entrées** (reels publiés, messages envoyés, séances), l'écran affiche les **sorties** (abonnés, kilos, revenu). Aucun point ne dépend directement d'un chiffre d'abonnés ou de revenu hors jalons.

### P4-C. UI
Route `/campaigns` : trois cartes (Icon, Olympian, Empire) avec barre de progression, boss, échéance, écart à la ligne, missions rattachées, dernier relevé. Sur **Today**, une bande de trois barres compactes (un tap ouvre la campagne). Saisie des relevés (poids, abonnés, revenu) en 2 taps. L'échéance non confirmée s'affiche "to confirm" avec un bouton.

## P5. Cycle de vie, cartes de quêtes, analyste

### P5-A. Cycle de vie des habitudes
Selon `habit_lifecycle` : *forming* (21 premières validations vérifiées, points ×1,25), *building* (22 à 66, ×1,0), *automatic* (67 et plus, ×0,5). **Seuls les points changent** : l'XP et l'exigence du Perfect Day restent. S'applique uniquement aux clés listées dans `applies_to_keys` ; les habitudes d'effort ne deviennent jamais automatiques. Étape visible sur la fiche de l'habitude.

### P5-B. Cartes de quêtes (side quests)
Selon `side_quests` : chaque jour **3 cartes**, on en choisit **1** (le choix donne le sentiment de contrôle), reroll à 10 points (objet `quest_reroll`), **première découverte d'un lieu ×2** (`life_place_visits` existant), quota d'une aventure par semaine. Sources : lieux non visités de `life_places`, modèles de défis typés par lieu, cartes bonus. Points de 30 à 80, XP dans le domaine `explorer` (à ajouter aux stats si absent). Réutiliser les missions autonomes et les blips de la carte : pas de second système.

### P5-C. Analyste : contrôle Goodhart
Dans le bilan du dimanche de `lifesium-analyst` (`prompts/lifesium/agents/analyst.md`), ajouter `meta_review` : points gagnés et dépensés, ratio de stock, parts de jours Chain et Perfect, achats ; **comparaison des points avec les indicateurs réels de chaque campagne**. Si les points montent et que les chiffres réels stagnent, le dire **en une ligne, sans reproche**. Les propositions de changement de prix arrivent comme propositions et **attendent un Accept**.

## Interface (récapitulatif, mobile-first iPhone d'abord)
- **Today** : anneau de points du jour, chaîne du matin (3 pastilles), prochaine récompense épinglée, bande des trois campagnes, séries (Chain, Perfect, boucliers), cartes de quête du jour.
- **Retour immédiat à chaque validation** : compteur de points qui monte, retour haptique, son discret (désactivable), flash visible sur un critique. Respecter `prefers-reduced-motion`.
- **Fin de journée** : note S/A/B/C/D, coffre, bilan court. Ouverture une fois, ton informatif.
- **Tap sur un gain** : détail de calcul (`breakdown`).
- **Character** : niveau, XP, rangs existants, séries records, inventaire.
- Aucune interface ne modifie directement points, XP ou séries : tout passe par le serveur.

## Tests (auto-test existant étendu, tous verts)
1. `awardXp` refuse les valeurs négatives ; un `sourceId` rejoué ne double pas.
2. Le client ne peut pas envoyer `xp`, `points`, `verified`, `day`, `taken_at`, `cash` (400).
3. Ordre des multiplicateurs vérifié sur un cas calculé à la main ; plafond mou appliqué.
4. Jour parfait : bonus immédiat à la dernière validation, une seule fois. Chaîne du matin avant 09:00 seulement.
5. Série : grâce (un trou par 7 jours), bouclier auto, retour ×1,5, jour STAND DOWN qui gèle sans pénalité, jalon versé une seule fois.
6. Boutique : solde = gagné + portefeuille ; prix d'escalade ; réflexion de 24 h au seuil ; expiration = remboursement intégral ; double clic ou deux onglets = une seule dépense ; STAND DOWN bloque l'achat ; `blocked_when` Olympian.
7. Tirages : idempotents, graine stockée, distribution du coffre conforme.
8. Campagnes : écart à la ligne Olympian calculé sur 89,5 kg au 17/11, 86,3 kg au 31/12 ; échéance non confirmée affichée comme telle.
9. **Garde de ton** : aucun texte ne contient les expressions de `copy.banned`.
10. `db:check-boundary` : aucune table `nerve_*` touchée.

## Définition de "fini"
Simulateur livré avec résultats dans `review/economy-sim.md` et critères tenus ; migrations idempotentes appliquées et schéma Prisma à jour ; une journée complète jouable de bout en bout sur iPhone (valider les habitudes, voir le jour parfait, ouvrir le coffre, acheter un repas triche, voir la barre de campagne bouger) ; boutique, séries, campagnes et cartes de quêtes utilisables ; toutes les valeurs lues dans `lifesium-engine.json` et modifiables dans Settings ; `DECISIONS.md` à jour ; build, types, frontière de base et auto-test verts.

## Hors périmètre (LOT26, après le premier client clos en outbound)
Compteur de compétences (billard, heures, niveaux), écran permanent `/wall`, enveloppes d'argent (réserve d'impôt, investissement, fonds Plaisir) et lien avec la boutique, radar des domaines, règles de rappels (eau, tâches du jour), générateur de quêtes saisonnières. Aucune publication automatique, aucun paiement déclenché par l'app.
