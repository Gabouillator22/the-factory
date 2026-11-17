# LOT 27 — L.Y.F.E : implémenter la Game Bible (arc, économie, campagnes, atlas)

Source : « The Factory Lyfe — Game Bible » (26 pages, 17/11/2026). **Elle est la source de vérité.** Toutes ses données sont dans `migration/data/lifesium-bible.json` (validé par `npm run validate:bible`). **Ne rien coder en dur, ne rien deviner : lire ce JSON.** Une valeur absente de la Bible n'existe pas : on la demande à Gabriel dans l'app.

Ce LOT remplace les valeurs de LOT25 là où elles se contredisent (section 1), s'appuie sur le reste de LOT25 (moteur, portefeuille, boutique, tirages serveur) et sur LOT26 (mobile, carte, sons). **Ordre d'exécution : LOT26 M0 (stabilité) → ce LOT → reste de LOT26.** Ne pas démarrer ce LOT tant que `/today` met plus de 2 s à répondre.

Règles inchangées : UI en anglais ; migrations = scripts idempotents `migration/*.js` via `_db.js`, puis schéma Prisma à la main, puis `npx prisma generate`, jamais `db push` ni `migrate` ; zéro table `nerve_*` ; `npm run db:check-boundary` avant/après chaque phase ; `npm run predeploy` avant chaque push ; aucun secret lu ni affiché ; le client n'envoie jamais `xp`, `points`, `verified`, `day`, `taken_at`, `cash` ; tirages côté serveur ; l'app ne paie ni ne déplace jamais d'argent réel ; aucune migration n'avale ses erreurs.

## 1. Conflits tranchés (la Bible gagne)

| Sujet | Avant (LOT25 / repo) | Maintenant |
|---|---|---|
| XP vs points | points ≈ XP/2 (jour parfait 401 XP / 201 pts) | **Chaque action paie le même montant en XP et en points.** Jour parfait ≈ 475 à 505. Les valeurs de `lifesium-content.json` (habitudes) sont remplacées par `earn_daily`. |
| Niveaux | `xpToNext = round(100·level^1.3)`, 75 niveaux | **10 niveaux** de la table `ranks` du JSON (Rookie 0 → Icon 180 000). `ranks.ts` lit le JSON. Les niveaux existants de `life_character` sont recalculés depuis `xp` total (aucune perte d'XP). |
| Multiplicateur de série | +2 %/jour, plafond ×1,25 | **Série de jours parfaits** : 3 j ×1,1 · 7 j ×1,25 · 14 j ×1,5 · 30 j ×2, sur tous les points du jour. |
| Pause / grâce / bouclier | grâce 1 jour/7, bouclier auto | **Heat** (section 5). Le bouclier automatique disparaît ; le **Rest Day Pass** (1 500, 1/semaine) protège la série. Pas de « grâce » cachée. |
| Taxe | Build Tax = plafond hebdo d'XP du domaine systems | **Tinkerer** : −50 points par heure d'outillage interne avant 10k/mois EMPIRE ; **jamais d'XP retiré**. Tinkerer remplace Build Tax (désactiver `rules.build_tax`). |
| Chapitres | Blackwater (Hardpoint, Zero Hour), Leverage 2027 | **4 saisons** (`seasons`) et **3 chapitres S1** (`chapters`). Blackwater/Leverage sont archivés (lecture seule, contexte). |
| Campagnes | Icon, Olympian, Empire (LOT25 tracks) | **5 campagnes** : EMPIRE, ICON, OLYMPIAN, MERCENARY, IRON DISCIPLINE. Chaque mission, habitude et quête appartient à **exactement une** campagne. |
| Prix boutique | `lifesium-engine.json` shop.items | `bank.items` de la Bible. Les 3 tiers deviennent Quick / Mid / Big. Réflexion 24 h à partir de 500 points de LOT25 reste (c'est une protection, pas une règle de la Bible) ; à confirmer avec Gabriel dans Settings, désactivable. |
| Boutique verrouillée | STAND DOWN | **Heat ≥ 3** verrouille la boutique (on gagne, on ne dépense pas). |
| Rangs/persos | Jocko, Goggins, Lav, Healer… | Ajouter Mike, Mathieu, Justin, The Crew, Hermes, Director comme personnages (section 9). Garder les existants. |

Écrire chaque arbitrage dans `DECISIONS.md`. Si un test existant casse parce qu'il encode l'ancienne règle, **mettre le test à jour et le dire**, ne pas contourner la règle.

## 2. Données (migration `migration/add-lyfe-bible.js`)

Idempotente, par `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`, puis schéma Prisma à la main.
- `life_campaigns` : `key` unique, `name`, `type` (`main|campaign|big_quest|always_on`), `goal`, `deadline` (DATE null), `deadline_confirm` bool, `start_value`, `status`, `meta` JSON. Semée depuis `campaigns`.
- `life_seasons` (`key`, `index`, `name`, `start`, `end`, `theme`, `boss_key`) et chapitres : réutiliser `life_story_missions.chapter` ; table `life_chapters` (`season_key`, `index`, `key`, `name`, `start`, `end`, `goal`).
- Ajouter `campaign_key` (texte, FK logique) à `life_habits`, `life_missions`, `life_story_missions`, `life_challenge_templates`. Valeur par défaut : `iron_discipline`. Remplir depuis `earn_daily[].campaign`.
- Missions de campagne : semer `campaign_missions` dans `life_story_missions` (`key` = `key` JSON, `chapter` = index de saison, `points`/`xp` = `reward`, `status` = `available` si la saison est en cours, sinon `locked`). Les missions `boss: true` portent `proof_data.boss = true`. Les missions `metric` (abonnés, revenu) se valident depuis `life_track_readings` (LOT25 P4-A), jamais à la main.
- Missions secondaires : `side_missions` → `life_story_missions` avec `type = 'side'` (ajouter la colonne `kind`), `checklist` JSON **construite par l'app au démarrage** (voir section 7), `repeatable`.
- `life_heat_events` : `id`, `day`, `delta` (+1/−1), `reason` (`missed_core_day|no_go_broken|olympian_checkpoint|mercenary_overtime|perfect_day|redemption`), `heat_after`. **Heat = dernier `heat_after`**, jamais une colonne modifiable.
- Portefeuille (LOT25 P2-A) : ajouter `kind = 'tax'` (Tinkerer) : points négatifs, **plancher du solde à 0**, jamais d'XP négatif. Vaults : `life_vaults` (`key`, `pct`, `balance_cents`), `life_vault_events` (`kind` `income_split|transfer|spend`, `cents`, `vault_key`, `ref`), saisis par Gabriel ; **aucun virement réel**.
- Compétences : `life_skills` (`key`, `hours`, `rank_index`), `life_skill_logs` (`skill_key`, `day`, `hours`, `extra` JSON, `capture_id`). 10 PTS/h ; chaque rang atteint verse 200/500/1 500/4 000 par `awardXp` (`sourceType: skill_rank`).
- Atlas : étendre `life_places` / `life_challenge_templates` : `pin_type` (`main|encounter|activity|collectible|random_event|safehouse`), `zone_key`, `rarity` (C/R/E/L), `collection_key`. Tables `life_encounters` (`key`, `place_hint`, `parts` JSON, `unlock`) et `life_encounter_progress` (`encounter_key`, `place_id`, `part`, `done_at`). Table `life_collection_progress` (`collection_key`, `place_id`, `day`).
- Semer **sans écraser les modifications de Gabriel** : upsert par `key`, ne pas réactiver ce qu'il a désactivé.

Seed : `migration/seed-lifesium-bible.js` (idempotent). Il lit uniquement `lifesium-bible.json`.
Ne pas lancer avant `migration/add-lyfe-bible.js` appliqué et `npx prisma generate`. Habitudes : les 22 lignes `earn_daily` remplacent les 20 actuelles (mêmes noms quand ils existent ; sinon créer ; désactiver les anciennes seulement si elles n'ont aucun log, sinon les garder inactives avec l'historique).

## 3. Moteur de points (étend `lib/lifesium/engine.ts` de LOT25)

- XP = points à l'action. `awardXp` reste le seul écrivain ; refuse toujours les valeurs négatives. La taxe Tinkerer passe par une ligne de **portefeuille** (`kind: tax`), pas par `awardXp`.
- **Jour parfait** = toutes les habitudes `core: true`, **avec `heavy_session` OU `muay_thai`** (l'une des deux suffit). Bonus +100 versé au moment de la dernière validation (`sourceType: perfect_day`, `sourceId` = jour).
- `content_10_bonus` (+30) se déclenche automatiquement quand reels ≥ 5, carrousels ≥ 2, tweets ≥ 10 sont validés le même jour.
- **Série de jours parfaits** + **série du matin** (réveil 06:00 + pesée + protocole matin, tout avant 07:00, heure de Bangkok). Multiplicateurs de la Bible sur **tous les points du jour**, y compris extras. Le multiplicateur du jour est figé à la première validation du jour pour éviter une valeur qui change en cours de journée.
- `breakdown` (LOT25) détaille : base, multiplicateur de série, bonus.
- DMs : `outbound_dms_100` → 50 ; partiel 15 par tranche de 25 (`partial`), plafonné à 50.
- Extras (`earn_extras`) : chacun est une source `awardXp` idempotente ou une action manuelle validée serveur (débrief hebdo, photo hebdo, tanning avec contrôle d'heure hors 11:00–15:00, co-op Justin +10).
- Calibrage : exécuter `npm run lifesium:economy-sim` (LOT25 P0) **avec les valeurs de la Bible** et ajuster **uniquement la config**, pas le code. Cibles de la Bible : jour parfait ≈ 500, semaine forte 3 000–4 000, spa = 3 jours parfaits. Si le simulateur montre une dérive, la signaler à Gabriel, ne pas changer les prix de la Bible seul.

## 4. Campagnes, saisons, chapitres

- Saison en cours calculée par date (`seasons`), chapitre par date (`chapters`) dans le fuseau Bangkok. Le Director n'écrit pas les chapitres S2–S4 maintenant (`later_seasons_note`).
- Écran `/campaigns` : 5 cartes avec barre de progression, boss de saison, échéance, missions rattachées. EMPIRE = revenu du mois vs cible, ICON = abonnés et revenu IG, OLYMPIAN = poids vs ligne et checkpoints, MERCENARY = compte à rebours (échéance « to confirm » : suggérée 15/01/2027, Gabriel la fixe), IRON DISCIPLINE = habitudes du jour.
- **OLYMPIAN** : Gabriel saisit poids et masse grasse de départ (poids déjà connu : 89,5 kg au 17/11 ; masse grasse **inconnue**). L'app découpe l'écart en checkpoints hebdomadaires jusqu'au 28/02/2027. Checkpoint atteint = 300 ; manqué = Heat +1 et revue avec The Trainer. Pas de courbe de masse grasse avant la première mesure. Règle de sécurité de LOT25 conservée (perte > 1 %/semaine pendant deux semaines → l'analyste propose de déplacer la date, jamais de durcir).
- **MERCENARY** : à l'échéance dépassée, la quête passe en **Overtime** : reste ouverte, Heat +1 (une fois), Director émet un plan plus serré (`callLlm`, validation de Gabriel).
- Les points récompensent des **entrées** (posts, DMs, séances) ; l'écran montre les **sorties** (abonnés, kilos, revenu). Les jalons de la Bible (20k abonnés, 10k IG/mois, etc.) sont les seules exceptions, et ils se valident sur des `life_track_readings` vérifiés.
- Boss de saison : bouton « Boss » seulement quand la métrique est atteinte et lue ; chaque boss EMPIRE déclenche la mission « Move a set amount into Invest » (500). Gabriel saisit le montant ; l'app ne déplace rien.

## 5. Heat

Selon `heat` du JSON : +1 pour jour core manqué (à la clôture de 04:00, idempotent par jour), règle No-Go brisée, checkpoint Olympian manqué, Overtime Mercenary. −1 pour chaque jour parfait. **Heat ≥ 3 : boutique verrouillée** (on voit les prix, on ne peut pas acheter, message informatif : « Shop locked at Heat 3. Earn it back: one Perfect Day = −1 »). **Heat 5 = Busted** : le multiplicateur de série revient à ×1, The Discipline Officer émet la mission **Redemption** (3 jours parfaits d'affilée, 500). Heat ne descend jamais en dessous de 0 ni ne monte au-dessus de 5. Jour STAND DOWN de LOT23 : **aucun Heat**, série gelée (garder cette sécurité).
Ton : pas de menace. Texte type « Heat 2. A Perfect Day takes it down to 1. » Respecter `copy.banned` (test de LOT25).

## 6. Boutique (Bank) et vaults

- Prix, paliers, limites (`limit_per_7_days`, `limit_per_week`, `weekend_only`, `needs: clean_streak_7`) lus dans `bank.items`. Cheat meal exige un jeton `cheat_meal_token` donné par `clean_streak_7` (200 points) ; 1 par 7 jours. Rest Day Pass : 1/semaine, protège la série du jour (pas de Heat, pas de rupture).
- Remises : Commander (niveau 6) −10 % sur tous les articles `big` ; quête Légendaire « Island day trip » → −50 % sur `island_trip` (une fois).
- **Articles avec coût réel** (`real_money`) : doivent respecter à la fois le solde de points **et** le solde du Fun Vault. L'app demande le montant, crée la dépense planifiée (LOT23) et ne paie jamais.
- Chaque achat est journalisé à l'achat (tableau « what your dopamine cost »).
- Vaults : à chaque revenu saisi par Gabriel, répartition proposée selon `vaults.items` (25/40/20/10/5, **modifiable**, « template, not financial advice »). Missions d'argent de `money_missions`.
- UI : la boutique est un onglet principal (LOT26 M8).

## 7. Missions secondaires et checklists

Au démarrage d'une side mission (`side_missions`), l'app **construit la checklist** avec `callLlm` (agent `lifesium-mission-writer`), la montre à Gabriel pour **confirmer** avant de l'enregistrer. Pas d'étape inventée sur des faits réels (permis thaïlandais : lister les étapes **demandées à Gabriel**, jamais supposées). Récompenses et déblocages (`unlocks`) lus dans le JSON. Missions `repeatable` (Clean House, The Batch) se rejouent sans limite mais sont plafonnées à 1/jour côté serveur.

## 8. Générateur de quêtes et Atlas (étend LOT25 P5-B et LOT26 M2)

- **Toujours 3 missions vivantes sur la carte + 1 mission du jour à 12:00** ; en terminer une en fait apparaître une nouvelle. Générateur : `Template × Location × Modifier × Condition` (`generator`). Fournir ≥ 50 templates (7 amorces fournies) et ≥ 15 modifiers (10 fournis) en s'inspirant des challenges de l'atlas ; **le contenu manquant est écrit par `callLlm`, validé par Gabriel avant activation**, pas deviné.
- Raretés tirées **côté serveur avec graine stockée** (`life_rolls`, LOT25 P3) : 60/25/12/3, récompenses 30/75/150/400. Niveau 5 (Captain) double la chance Légendaire. Série de jours parfaits longue augmente les chances d'Epic/Legendary.
- Pondération campagne : ICON en retard → plus de contenu ; OLYMPIAN en retard → corps ; MERCENARY proche de l'échéance → social. Heat élevé → missions courtes et calmes.
- **Sécurité** : pas de mission mer quand les vagues sont dangereuses ; extérieur hors 11:00–15:00 (UV) ; rien après 21:00. **Pas de répétition** : même lieu 14 jours, même template 3 jours.
- **Chaînes** : 3 missions au même lieu → une rencontre apparaît à ce lieu.
- **Reroll** 20 points, 2 par jour. **Skip** gratuit : la mission disparaît, une nouvelle arrive dans 2 h.
- **Wildcard** : 1 Epic surprise par semaine.
- **Atlas manuel** : semer les 12 rencontres (3 parties chacune, sauf Lost Tourist qui n'en a que 2 dans la Bible), 45 missions de zone (`atlas.zones`), 5 familles de challenges (`challenges`), 8 collections (`collectibles`), 6 événements aléatoires (`random_events`, expirent en 60–90 min, déclenchés par météo/position/heure).
- **Pins** : six types, couleurs de la Bible (or, violet, bleu, blanc, rouge, vert) dans la carte LOT26. Les événements aléatoires apparaissent près de la position réelle seulement si Gabriel a accordé la géolocalisation ; sinon ils sont proposés dans la liste.
- Collections : compléter un set verse son bonus (`sourceType: collection`, `sourceId` = clé du set). « Island Map » : 50 lieux pinnés → badge ; « every pin » : 10 000.
- Lieux inconnus : si un lieu de la Bible n'existe pas dans `life_places`, le créer sans coordonnées inventées ; **les coordonnées sont obtenues du fournisseur de carte ou saisies par Gabriel**.

## 9. Casting

Ajouter à `life_cast` (avec bible `prompts/lifesium/cast/<key>.md`, rôle uniquement tiré de `cast_roles`) : Mike, Mathieu, Justin, The Crew, Hermes, Alfred, The Director. Pour les vrais alliés (Mike, Mathieu, Justin), **pas de portrait généré sans l'accord de Gabriel** : initiales sur fond de couleur tant qu'il n'a pas fourni de photo. Rivaux Tinkerer et Drift ajoutés. Voix et déclencheurs de `cast_roles.voices` (Goggins 06:00, Hormozi aux blocs DM, Healer si sommeil/stress glisse, etc.) alimentent les notifications de LOT26 M6.
Mathieu : le Weekly Debrief du dimanche est une mission fixe (+100). Les clients Audrey (Optimise et Vous) et Steve (Flunter) créent des entrées du coffre « case file » ; ne pas ajouter leur contenu sans validation de Gabriel.

## 10. Compétences, rangs, badges

- `skills` : 9 compétences, rangs aux seuils 10 / 50 / 150 / 400 h. Écran de saisie en 2 taps (heures + champ spécifique).
- Rangs : table `ranks`, déblocages (cast, Safehouses, effets) **réellement appliqués** : Captain double la chance Legendary, Commander −10 % Big, etc. Rien n'est « juste affiché ».
- Badges : 13 de la table `badges` ; les conditions (série du matin 7/30, No-Go 30 jours, eau 30 jours, 100 posts, etc.) sont évaluées côté serveur à la clôture.
- Le niveau 10 « Icon » ouvre les crédits de fin : écran simple, pas de contenu à inventer maintenant.

## 11. Command center (`/command`)

Écran plein écran (TV/PC, mobile en lecture), grille de `command_center.layout` : barre du haut (niveau, XP jusqu'au prochain rang, solde PTS, Heat 0–5, série, multiplicateur, météo), gauche (The Call + quête du jour), centre (5 barres de campagne), droite (Bank + carte avec pins du jour), bas (ticker des messages cast et rappels, Lifesium Radio = le lecteur Spotify prévu). **4 modes automatiques** : Morning 06:00–09:30, Day, Close 20:30, Night 21:00 (score du jour et série seulement, aucune autre information jusqu'à 06:00). Temps réel par Supabase Realtime ou polling 15 s. `prefers-reduced-motion` respecté. Aucun survol requis, texte lisible à 3 m.

## 12. Rappels

`reminders` du JSON via le scheduler : 06:00, eau 09/11/13/15/17 (600 ml chacun), blocs DM 07:30 et 19:00, quête du jour 12:00, statut 18:00, clôture 20:30, écrans 20:45. Chaque rappel est une notification push (LOT26 M6) avec l'identité de la voix concernée, **dédoublonnée** (une seule par créneau), silencieuse entre 21:00 et 06:00 sauf le réveil. Réglable par type dans Settings.

## 13. Interface (rappel, détails dans LOT26)

Onglets TODAY · MAP · CAPTURE · SHOP · ME. Today : anneau de points, Heat, série et multiplicateur, The Call, quête du jour, bande des campagnes. Écran de fin de saison/boss : célébration plein écran (LOT26 M4). Tout texte d'interface en anglais, ton informatif, jamais menaçant.

## 14. Tests (étendre `npm run lifesium:selftest` et ajouter `tests/bible.test.ts`)

1. `npm run validate:bible` vert.
2. Jour parfait : 505 avec Heavy + Muay Thai, 475 avec une seule ; bonus +100 versé une fois ; `content_10_bonus` déclenché une fois.
3. Multiplicateurs ×1,1/1,25/1,5/2 aux jours 3/7/14/30 ; figé à la première validation du jour ; ×1 à Heat 5.
4. Heat : +1 / −1 idempotents par jour ; bornes 0 et 5 ; boutique verrouillée à 3 ; Redemption émise à 5 ; STAND DOWN n'ajoute rien.
5. Tinkerer : −50 par heure en ligne de portefeuille, solde jamais < 0, XP inchangé, plus rien après le client n°5.
6. Boutique : prix du JSON, cheat meal exige le jeton et 1 par 7 jours, Rest Day Pass 1 par semaine, remises Commander et Legendary, article à coût réel refusé sans solde Fun Vault, achat idempotent.
7. Générateur : raretés ≈ 60/25/12/3 sur 10 000 tirages à graine fixe ; même graine = même résultat ; pas de répétition lieu 14 j / template 3 j ; aucune mission mer par vagues dangereuses ; rien après 21:00 ; 3 missions vivantes en permanence.
8. Rangs : seuils du JSON, effets appliqués, niveaux existants recalculés sans perte d'XP.
9. Campagnes : chaque mission/habitude a exactement une `campaign_key` ; MERCENARY Overtime donne Heat +1 une seule fois ; Olympian ne trace pas de masse grasse avant première mesure.
10. Garde de ton : aucune chaîne de l'interface ni notification ne contient `copy.banned` ni de menace de perte.
11. `db:check-boundary`, types, build, `predeploy` verts.

## 15. Définition de « fini »

Une journée complète jouable sur iPhone : valider les habitudes, voir la série et le multiplicateur monter, atteindre le jour parfait (+100), voir Heat baisser, ouvrir une quête du jour, acheter un repas triche ou un Rest Day Pass dans la Bank, voir la barre d'une campagne bouger. Les 5 campagnes visibles avec leurs missions. Commande `/command` fonctionnelle. `DECISIONS.md` à jour avec chaque arbitrage de la section 1. Tout ce que la Bible ne donne pas (échéance Mercenary, masse grasse de départ, coordonnées, templates manquants, photos des alliés) est **demandé à Gabriel dans l'app**, jamais inventé.

## Hors périmètre
Chapitres S2–S4 (écrits par le Director quand la saison s'ouvre), publication automatique, paiements réels, virements entre coffres, génération de portraits des vrais alliés.
