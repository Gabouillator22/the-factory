# LOT 16 — The Factory devient le système nerveux de La Forge (Business OS + Content Factory + refonte DA Skynet)

## Contexte

The Factory était jusqu'ici un outil de contenu (pillars → pieces → waterfall). Elle devient maintenant l'**OS business complet** de Gabriel. Ce LOT fait deux choses en parallèle :

1. **Restructuration produit** : tout ce qui existe aujourd'hui (pillars, ideas, scripts, carousels, waterfall, veille, production...) devient une **section** de l'app : "Content Factory". On ajoute à côté un **Business OS** natif : clients, tâches, projets, KPIs business, argent généré, agenda, alertes.
2. **Refonte visuelle complète** : la DA actuelle ("editing room" vert forêt/teal, voir `DESIGN.md`) est remplacée par la DA **Skynet** (noir pur, accent bleu clair glassmorphism), qui est la DA de référence de tout l'écosystème Gabriel (SKYNET SaaS, et maintenant The Factory).

Ne pas construire une nouvelle app : tout reste dans le repo `the-factory` actuel, Next.js 14 App Router + Prisma + Supabase (direct Postgres, pas PostgREST comme SKYNET SaaS — vérifier `lib/prisma.ts` / `prisma/schema.prisma` avant toute requête).

## Frontière avec Nerve — à respecter strictement

Il existe un autre SaaS, **Nerve**, sur le même Supabase, avec ses propres tables `nerve_*` (`nerve_tasks`, `nerve_projects`, `nerve_objectives`, `nerve_key_results`, `nerve_daily_plans`, `nerve_time_entries`, `nerve_notifications`, `nerve_workload_alerts`, etc. — liste complète dans `db/nerve-tables.json`). Ce fichier porte la mention `"NE JAMAIS LIRE NI ÉCRIRE DEPUIS THE FACTORY"`.

**Ce LOT ne touche pas aux tables `nerve_*`.** Le Business OS décrit ci-dessous crée ses **propres tables neuves**, préfixées `biz_` (ou namespace Prisma équivalent), dans le schéma de The Factory. C'est un choix délibéré : Nerve est un produit séparé et la frontière existante ne doit pas être percée pour ce chantier. Si le modèle de données de Nerve semble conceptuellement proche (tâches, projets), il ne doit être ni réutilisé ni importé — repartir d'un schéma propre à The Factory.

Après la migration, lancer `npm run db:check-boundary` (le script existant qui vérifie la frontière Factory/Nerve) et confirmer qu'il passe toujours.

## 1. Refonte visuelle — remplacer la DA "editing room" par la DA Skynet

**Fichiers à modifier :** `app/globals.css`, `app/fixes.css`, `app/ux.css`, `tailwind.config.ts`, et tout fichier CSS qui redéfinit les tokens actuels (`DESIGN.md` liste les tokens actuels à supprimer).

Remplacer entièrement le bloc de tokens `:root` actuel (Canvas `#080B09`, Forest `#284C40`, Deep teal `#173A40`, Focus `#8AB6A3`, Manrope/Newsreader...) par les tokens Skynet, copiés depuis `SKYNET SaaS/app/globals.css` (repo voisin, chemin : `~/Desktop/GAB SECOND BRAIN/00 Human/60 Areas/Clients/Steve Inacio/SKYNET SaaS`) :

```css
:root {
  --black: #000000; --bg-base: #000000; --bg-deep: #0a0a0a; --navy-2: #0a0a0a; --navy-3: #141414;
  --slate: #6e6e73; --mist: #a1a1a6; --white: #f5f5f7; --bg-surface: rgba(255,255,255,.035);
  --bg-surface-hover: rgba(255,255,255,.065); --bg-elevated: rgba(10,14,18,.78); --border-glass: rgba(255,255,255,.10);
  --border-glass-hover: rgba(255,255,255,.14); --line: rgba(255,255,255,.08); --sky: #cfe6ff; --sky-glow: rgba(150,200,255,.55); --accent: #cfe6ff; --accent-rgb: 207, 230, 255;
  --accent-dim: rgb(var(--accent-rgb) / .12); --accent-glow: rgb(var(--accent-rgb) / .22); --text-primary: #f5f7f7;
  --text-secondary: #a1a1a6; --text-muted: #6e6e73; --success: #62e3cf; --warning: #ffc24a; --danger: #ff5e57;
  --chart-grid: rgba(255,255,255,.08); --chart-text: rgba(255,255,255,.5);
  --chart-tooltip-bg: #111; --chart-tooltip-border: rgba(255,255,255,.12); --chart-tooltip-text: #fff;
  --sans: var(--font-sans), Arial, Helvetica, sans-serif; --mono: var(--font-mono), monospace;
}
```

(Garder `--font-sans`/`--font-mono` tels que chargés par The Factory aujourd'hui — ne pas réimporter Geist si un autre choix typographique a déjà été fait pour Business OS, voir section 2bis. Les `--chart-leads`/`--chart-calls`/etc. de Skynet sont spécifiques au vocabulaire CRM de Skynet : ne pas les copier tels quels, redéfinir un jeu de couleurs de séries équivalent pour les graphes business de la Factory, dans le même esprit visuel.)

Porter aussi les classes utilitaires de `.glass`, `.glass-nav`, `.glass-control`, `.field`, `.label`, `.chart-frame`/`.chart-tooltip`, `.table-row`, `.accent-link`, `[data-status-tone]` depuis `SKYNET SaaS/app/globals.css` et `black-theme.css` — ce sont les briques visuelles réutilisées partout (cartes, KPI, formulaires, tableaux). Adapter les sélecteurs spécifiques à Skynet (`.crm-*`, `.sky-chat-*`, `.agent-network-*`) uniquement si des équivalents sont nécessaires côté Factory (ex. un `.agent-network-*` pourrait servir pour visualiser le graphe de pillars existant — réutiliser le pattern, pas copier le sélecteur).

`tailwind.config.ts` : aligner `colors.accent` sur `rgb(var(--accent-rgb) / <alpha-value>)` comme dans Skynet, supprimer toute couleur forêt/teal custom (`ink`, etc. si propres à l'ancienne DA).

Garder `[data-theme="light"]` comme point d'extension si un mode clair est voulu plus tard, mais le mode par défaut (sans attribut) doit être le noir pur Skynet — pas de thème clair à livrer dans ce LOT.

**Vérification visuelle obligatoire avant de considérer ce LOT terminé** : lancer `npm run dev`, ouvrir au moins 5 pages représentatives (dashboard racine, une page Content Factory existante, Clients, Tâches, Revenue) et confirmer que le fond est noir pur, l'accent bleu clair cohérent partout, aucune trace de vert forêt/teal résiduelle (grep `#284C40|#173A40|#8AB6A3|Forest|Deep teal` dans `app/` et `components/` après coup pour confirmer).

## 2. Restructuration de la navigation — deux mondes dans une seule app

**Fichier :** `components/factory-shell.tsx`

Remplacer la structure `groups` actuelle (Cockpit / Ideation / ... , tout plat) par une nav à deux niveaux :

```
BUSINESS OS
  Aujourd'hui          /today            (refonte, voir section 3)
  Clients              /clients          (nouveau)
  Tâches               /tasks            (nouveau)
  Projets               /projects         (nouveau)
  Revenue                /revenue          (nouveau — KPIs, argent, graphes business ; voir note ci-dessous sur /pilotage)
  Agenda                /agenda           (nouveau — lecture calendrier)
  Alertes                /alerts           (nouveau)

CONTENT FACTORY
  Studio                /studio           (existant)
  Pillars                /pillars          (existant)
  Content ideas          /ideas            (existant)
  Waterfall              /waterfall        (existant)
  Production              /production       (existant)
  Pilotage                /pilotage         (existant — funnel ideas → pieces → published, reste tel quel sous Content Factory)
  Veille                 /veille           (existant)
  ... (tous les groupes existants "Ideation", "Production", "Veille", "Settings" etc. inchangés, simplement regroupés sous ce second bandeau)
```

**Important : `/pilotage` existe déjà** (`app/pilotage/page.tsx`, dashboard funnel ideas → pieces → published, orienté Content Factory). Ce LOT **ne doit pas** réutiliser ce chemin pour le nouveau tableau de bord KPI business — le nouveau tableau de bord business vit sur `/revenue` (voir section 4). `/pilotage` reste inchangé, simplement déplacé sous le bandeau "Content Factory" dans la nav.

Les deux blocs sont visuellement séparés par un libellé de section (style `.label` Skynet, pas un simple `<hr>`) — pas un second niveau de menu déroulant caché, les deux mondes doivent être visibles en permanence dans la sidebar. Garder le `AutonomyToggle` existant et le comportement responsive (`Menu`/`X` mobile) inchangés dans leur mécanique, seulement réaffectés au nouveau découpage.

La route racine `/` doit désormais pointer vers le nouveau tableau de bord Business OS (section 3), pas vers l'ancien dashboard contenu — déplacer l'ancien dashboard contenu vers `/content` ou `/studio` s'il n'y est pas déjà (vérifier `app/page.tsx` actuel avant de trancher, ne pas dupliquer de route).

## 2bis. Modèle de données — nouvelles tables `biz_*`

Ajouter au `prisma/schema.prisma` existant (ne pas créer un second client Prisma, un seul schéma) :

- `biz_clients` — id, nom, statut (`prospect|actif|pause|churn`), mrr_cents (int, argent récurrent en centimes — jamais de float pour de l'argent), date_debut, date_fin nullable, notes, created_at, updated_at.
- `biz_projects` — id, client_id nullable (FK `biz_clients`, un projet peut être interne sans client), nom, statut (`idee|en_cours|bloque|termine|annule`), date_debut, date_echeance nullable, owner (toujours Gabriel pour l'instant, mais garder le champ pour une future équipe), created_at, updated_at.
- `biz_tasks` — id, project_id nullable (FK `biz_projects`), client_id nullable (FK `biz_clients`, redondant avec project mais utile pour une tâche client sans projet formel), titre, description nullable, statut (`a_faire|en_cours|bloque|fait|annule`), priorite (`basse|normale|haute|urgente`), echeance nullable, source (`manuel|agent|calendrier`), created_at, updated_at, completed_at nullable.
- `biz_payments` — id, client_id (FK `biz_clients`), montant_cents (int), devise (défaut `EUR`), statut (`attendu|paye|en_retard|annule`), date_echeance, date_paiement nullable, description, created_at. (Source de vérité pour "argent généré" — pas de calcul d'argent ailleurs que sur cette table.)
- `biz_alerts` — id, type (`paiement_retard|tache_bloquee|echeance_proche|anomalie`), gravite (`info|attention|critique`), titre, description, lien_entite nullable (texte libre type `biz_tasks:123`), resolu (bool, défaut false), created_at, resolved_at nullable.
- `biz_calendar_events` — id, titre, debut (datetime), fin (datetime) nullable, source (`google|manuel`), external_id nullable (id de l'event côté Google si synchronisé), client_id nullable, created_at. (Table de cache en lecture — ne jamais écrire vers Google depuis ce LOT, voir section 7.)

Toutes les tables avec `created_at`/`updated_at` en `TIMESTAMPTZ NOT NULL DEFAULT now()`, ids en `TEXT PRIMARY KEY` (cuid généré côté app, comme `pillars`/`pieces`) — suivre très exactement la convention déjà en place.

**Ne jamais lancer `prisma migrate` ni `prisma db push` contre Supabase — `AGENTS.md` l'interdit explicitement dans ce repo.** La convention réelle du repo est un script Node par migration, dans `migration/`, qui utilise `migration/_db.js` (`connect()` + `db.query()` — ce helper bloque lui-même toute requête contenant `nerve_`, rien à faire de plus pour la frontière). Créer `migration/add-business-os.js` sur le modèle exact de `migration/add-connectivity-foundation.js` (`CREATE TABLE IF NOT EXISTS ...`, `CREATE INDEX IF NOT EXISTS ...`), puis l'exécuter avec `node migration/add-business-os.js`. Ajouter ensuite les modèles correspondants dans `prisma/schema.prisma` à la main (types `String @id`, pas de bloc `@@map` inutile si le nom de table matche déjà la convention) et lancer `npx prisma generate` (génère le client à partir du schéma, ne touche pas la base) — jamais `prisma generate --data-proxy` ni aucune commande qui écrit vers Supabase.

Mettre à jour `db/factory-tables.json` pour y ajouter les nouvelles tables `biz_*` (c'est la liste de référence utilisée par `scripts/check-boundary.js`).

## 3. Page `/today` — refonte en cockpit business

**Fichier :** `app/today/page.tsx` (existant, à refondre — ne pas créer une nouvelle route)

Doit afficher, dans l'esprit "cockpit du matin" :
- Une barre de KPIs (réutiliser le pattern `KPIBar`/`ChartCard` de Skynet — mêmes classes `.glass`, `.chart-frame`, `.label` portées en section 1) : MRR actuel (somme `biz_clients.mrr_cents` actifs), nombre de clients actifs, tâches en retard (`biz_tasks` où `echeance < now()` et statut non terminal), alertes non résolues (`biz_alerts.resolu = false`).
- Liste des tâches du jour (`biz_tasks` dont `echeance` tombe aujourd'hui ou sans échéance mais priorité `urgente`/`haute`), avec action rapide pour marquer "fait" inline (pas de navigation, mutation optimiste).
- Un aperçu agenda du jour (`biz_calendar_events` du jour, lecture seule).
- Un flux des dernières alertes (3-5 max, lien vers `/alerts`).
- Ne pas faire disparaître l'ancien contenu utile de `/today` s'il y en a (vérifier le fichier actuel avant de l'écraser — il peut déjà contenir une logique "brief du jour" côté Content Factory qui mérite de rester, en dessous du nouveau bloc business, pas supprimée silencieusement).

## 4. Pages nouvelles — CRUD complet, pas de maquette statique

Chaque page ci-dessous suit le pattern déjà en place dans le repo pour une entité CRUD (ex. inspirer la structure de `components/pillar-actions.tsx` + `components/pillars-top-list.tsx` + leurs routes API associées, ou l'équivalent le plus proche trouvé dans `app/api/`) : liste + création + édition inline + suppression (soft via changement de statut quand un statut existe, pas de delete dur sur `biz_payments`/`biz_clients`).

- **`/clients`** — liste des `biz_clients` (carte ou tableau, filtre par statut), création, édition. Clic sur un client → vue détail avec ses projets, tâches, paiements liés (jointures Prisma, pas de N+1 — `include` explicite).
- **`/tasks`** — vue type Kanban (colonnes = statut) ou liste filtrable, drag & drop en réutilisant `@dnd-kit/core`/`@dnd-kit/sortable` déjà en dépendance dans `package.json` (déjà utilisé ailleurs dans le repo — vérifier `components/` pour un exemple de drag&drop existant et suivre le même pattern plutôt que d'en réinventer un). Filtres par client/projet/priorité.
- **`/projects`** — liste des projets avec sous-tâches (`biz_tasks` filtrées par `project_id`), barre de progression simple (tâches faites / total).
- **`/revenue`** — tableau de bord KPI business (ne pas confondre avec `/pilotage` existant, qui reste le funnel Content Factory et n'est pas touché) : graphes temporels (Recharts, déjà en dépendance) sur le MRR dans le temps, les paiements reçus/attendus par mois, le nombre de tâches complétées par semaine. Réutiliser les helpers `CHART_GRID_PROPS`/`CHART_AXIS_PROPS`/`CHART_TOOLTIP_STYLE` du pattern Skynet (portés en section 1) pour que les graphes aient le rendu Skynet (grille fine, tooltip glass).
- **`/alerts`** — liste des `biz_alerts` non résolues en premier, action "résoudre" inline. Les alertes `paiement_retard`/`echeance_proche` sont générées par une règle simple exécutée à la lecture de la page (pas de cron dans ce LOT — calculer à la volée : paiement avec `statut = attendu` et `date_echeance < now()` ⇒ alerte virtuelle si aucune ligne `biz_alerts` correspondante n'existe déjà pour ce paiement ce jour-là, pour éviter les doublons). Les alertes `tache_bloquee` sont créées explicitement quand une tâche passe en statut `bloque` (hook dans la mutation de `/tasks`, pas de job séparé).
- **`/agenda`** — vue liste simple des `biz_calendar_events` à venir, groupés par jour. Lecture seule dans ce LOT (voir section 7 pour la synchro).

## 5. Alertes transverses

Toute mutation qui fait passer une tâche en `bloque`, ou un paiement en retard (calculé à la lecture comme ci-dessus), doit apparaître dans `/alerts` et dans le flux d'alertes de `/today`. Les alertes ne sont pas un système de notification push dans ce LOT (pas d'email, pas de Slack) — uniquement une table lue par l'UI. Ne pas construire d'infra de notification non demandée.

## 6. Content Factory — renommage, pas de refactor fonctionnel

Tout ce qui existe aujourd'hui (pillars, ideas, waterfall, production, veille, carrousels, agents d'écriture...) continue de fonctionner à l'identique. Le seul changement demandé sur cette partie dans ce LOT :
- Renommage visuel "The Factory" → le libellé produit affiché en haut de la sidebar devient **"The Factory"** toujours pour l'app globale, et le groupe de nav qui contient tout le contenu est libellé **"Content Factory"** (voir section 2).
- Aucune table, route API, ou composant du Content Factory existant ne doit être supprimé, renommé en base, ou déplacé fonctionnellement dans ce LOT. Seule la nav et la DA changent.

## 7. Agenda — lecture seule, pas d'écriture vers Google dans ce LOT

Gabriel veut à terme connecter son vrai Google Calendar. Dans ce LOT :
- Table `biz_calendar_events` sert de cache local, alimentée soit par import manuel (bouton "Ajouter un événement" simple dans `/agenda`, écrit directement dans `biz_calendar_events` avec `source: "manuel"`), soit par un futur job de synchro Google qui n'est **pas construit ici**.
- Ne pas implémenter d'OAuth Google ni d'appel à l'API Google Calendar dans ce LOT — c'est un chantier séparé (nécessite des credentials, consentement explicite de Gabriel, et un choix d'architecture read-only vs. read-write qui doit être discuté avant implémentation). Si le code actuel du repo a déjà un embryon d'intégration calendrier (vérifier `app/calendar/` et `app/calendrier/`, les deux dossiers existent et sont peut-être redondants ou l'un est un reste mort), l'auditer, documenter ce qui existe dans `DECISIONS.md`, mais ne pas fusionner Google Calendar en vrai dans ce LOT.

## Vérification

1. `npm run build` propre (zéro erreur TypeScript, zéro échec de prerender) — exécuter aussi `npx tsc --noEmit` en isolation avant le build pour détecter les erreurs de types tôt.
2. `npm run db:check-boundary` passe toujours (aucune table `nerve_*` touchée).
3. Vérification visuelle manuelle : fond noir pur partout, accent bleu clair cohérent, zéro trace résiduelle de l'ancienne DA (grep des anciens tokens, voir section 1).
4. Parcours fonctionnel : créer un client dans `/clients` → créer un projet lié → créer 2 tâches liées (une `bloque`) → vérifier qu'une alerte apparaît dans `/alerts` et dans `/today` → créer un paiement en retard → vérifier l'alerte correspondante → marquer une tâche "fait" depuis `/today` → vérifier la mise à jour du KPI "tâches en retard".
5. Nav : confirmer que les deux blocs Business OS / Content Factory sont visibles simultanément, que toutes les routes existantes du Content Factory répondent toujours (spot-check 5 routes existantes au hasard).
6. `git status` avant tout commit : confirmer qu'aucun fichier `.env*` n'est inclus, et que les dossiers `.next-*`/`.next2` (builds de debug accumulés, visibles dans l'arborescence actuelle du repo) ne sont pas commités s'ils ne le sont pas déjà.

## Hors scope (ne pas construire dans ce LOT)

- Intégration Google Calendar réelle (OAuth, lecture/écriture live) — section 7.
- Notifications push/email/Slack pour les alertes.
- Tout ce qui toucherait aux tables `nerve_*` ou au produit Nerve.
- Mode clair (`[data-theme="light"]`) pour la nouvelle DA.
- Déploiement Render — ce LOT reste en développement local jusqu'à validation visuelle et fonctionnelle de Gabriel ; le déploiement sera un LOT séparé une fois validé.
