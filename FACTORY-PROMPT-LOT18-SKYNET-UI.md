# LOT 18 — Port complet de l'UI Skynet dans The Factory / Lifesium

## Pourquoi ce LOT existe

Le LOT16 demandait "remplacer les couleurs par celles de Skynet". Résultat réel sur le repo : un bloc de tokens Skynet a été collé en tête de `app/globals.css` (ligne 3) mais **l'ancien bloc `:root` (ligne 14, `--accent:#3b82f6`, `--bg-base:#060606`) est toujours là, vient après, et gagne**. Le `body` garde un dégradé `rgba(59,130,246,…)`, `.button.primary` est codé en bleu `59,130,246` (10 occurrences), la police est Manrope/DM Mono, la sidebar est l'ancienne, les cartes sont `.glass-card` maison, les graphes Recharts/Tremor n'ont ni `chart-tooltip` ni tokens. Aucune classe du système Skynet (`.glass`, `.glass-nav`, `.field`, `.label`, `.chart-frame`, `.chart-tooltip`, `.grid-bg`, `.shimmer`) n'existe dans The Factory.

Donc l'app ressemble toujours à l'ancienne Factory. Ce LOT porte **le système entier**, pas une palette.

## Référence — à lire en entier avant de coder

Les fichiers source de Skynet sont copiés tels quels dans `design-reference/skynet/` (lecture seule, ne jamais les importer directement, ne pas les modifier) :

| Fichier | Ce qu'il définit |
|---|---|
| `globals.css` | tokens `:root`, `body` (gradient 145° `#0b1116 → #080808 → #050505`, fixed), `.glass`, `.glass-nav`, `.glass-control`, `.field`, `.date-control`, `.label`, `.mono`, `.grid-bg`, `.scrollbar`, `.shimmer`, `.pulse`, `.accent-link`, `.table-row`, `.chart-frame`, `.chart-tooltip*`, `.data-unavailable`, reduced-motion |
| `black-theme.css` | couche finale "black-first" chargée **après** Tailwind dans `layout.tsx` — surfaces, bordures, contrôles, overlays |
| `tailwind.config.ts` | `accent: rgb(var(--accent-rgb) / <alpha-value>)`, fonts Geist |
| `components/SkynetLayout.tsx` | sidebar flottante `glass-nav` (`fixed inset-y-4 left-4`, `rounded-[28px]`, 252px / 76px repliée, mobile off-canvas), header `glass-nav sticky` 82px, cloche notifications, ⌘K, chat |
| `components/SkynetMark.tsx` | marque (à adapter en LIFESIUM) |
| `components/ui.tsx` | `GlassCard` (title/subtitle/action/glow), `KPIBar`, `SectionHeader` (eyebrow/title/description/action), `StatusBadge` (tones), `LinkRow`, `RevealOnScroll`, `NVY_EASE` |
| `components/charts/ChartCard.tsx` | `ChartTooltip`, `CHART_GRID_PROPS`, `CHART_AXIS_PROPS`, `CHART_TOOLTIP_STYLE`, `CHART_COLORS` |
| `components/PageTransition.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, `DataTable.tsx`, `LiveIndicator.tsx`, `Toaster.tsx` | primitives |
| `dashboard-page.tsx` | exemple de page cible : `SectionHeader` + `KPIBar` + grille de `GlassCard` |

Règle : **le résultat doit être indiscernable de Skynet à l'œil** (même shell, mêmes cartes, mêmes champs, mêmes tooltips de graphe, même police), avec le contenu de The Factory / Business OS / Lifesium dedans. Pas d'interprétation libre.

## Contraintes repo (inchangées)

- Texte UI en anglais, routes canoniques inchangées.
- Aucune table, aucune migration dans ce LOT. Zéro `nerve_*`. `npm run db:check-boundary` avant/après.
- Ne pas casser les gates `script_validated` / `posted`.
- Ne pas toucher aux fichiers `lib/lifesium/*`, `app/api/**` (ce LOT est UI uniquement).

## Étapes

### 1. Fondations

1. `npm i geist` ; dans `app/layout.tsx` remplacer Manrope/DM Mono par `GeistSans` / `GeistMono` (`geist/font/sans`, `geist/font/mono`) exposés comme `--font-geist-sans` / `--font-geist-mono` ; garder `--font-sans`/`--font-mono` comme alias pour ne rien casser.
2. `app/globals.css` : **réécrire**. Ordre : `@tailwind` ×3 → bloc `:root` Skynet (copie exacte de la référence, plus les `--platform-*` de la Factory et `--chart-*` déjà présents) → tout le système de classes Skynet (copie exacte) → **puis seulement** les classes propres à la Factory encore nécessaires (board kanban, media grid, modal, login…), réécrites sur les tokens. **Supprimer** l'ancien bloc `:root`, toute occurrence de `59,130,246` / `#3b82f6`, `.glass-card` (remplacée par `.glass`), les couleurs `--success/--warning/--danger` vertes/jaunes de l'ancien bloc.
3. Créer `app/black-theme.css` (copie de la référence) importé **après** `globals.css` dans `layout.tsx`.
4. `tailwind.config.ts` : ajouter `colors.accent = rgb(var(--accent-rgb) / <alpha-value>)` et les `fontFamily` Geist.
5. `components/app-chrome.tsx` : l'accent par défaut est `#cfe6ff` ; si `/api/settings` renvoie encore `#3b82f6` en base, l'ignorer et appliquer `#cfe6ff` (et mettre aussi à jour `--accent-rgb`, sinon `accent-dim`/`accent-glow` restent faux).

### 2. Shell

Réécrire `components/factory-shell.tsx` en **clone structurel de `SkynetLayout.tsx`** : sidebar `glass-nav` flottante repliable (252/76px), sections `BUSINESS OS` / `LIFE` / `CONTENT FACTORY` avec le composant de groupe existant (`nav-group`, `nav-section-label`, compteurs), icônes `lucide-react`, marque `SkynetMark` adaptée (`LIFESIUM`), header `glass-nav sticky` 82px avec recherche ⌘K (palette existante dans `app-chrome.tsx`), cloche notifications (Lifesium A7), indicateur live, bouton **Capture** (Lifesium) à droite. Mobile : off-canvas identique à Skynet. `PageTransition` autour du contenu. Vérifier que les 64 pages qui importent `FactoryShell` compilent sans changer leur signature.

### 3. Primitives partagées

Créer `components/ui/skynet.tsx` : port 1:1 de `ui.tsx` (`GlassCard`, `KPIBar`, `SectionHeader`, `StatusBadge`, `LinkRow`, `RevealOnScroll`, `NVY_EASE`) et `components/charts/chart-card.tsx` : port de `ChartCard.tsx` (`ChartTooltip`, `CHART_*`), avec une palette `CHART_COLORS` propre à la Factory : `--chart-leads`-style tokens pour `business`, `content`, `money`, `discipline`, `gym`, `health` (6 couleurs désaturées dans l'esprit des 4 de Skynet : `#7388ff #55b7ad #e6ad59 #e87979` + 2 à ajouter : `#cfb7ff`, `#8dbbff`).

`StatusBadge` : mapper les statuts Factory/Business OS/Lifesium sur les tons `success | warning | danger | neutral | accent` (`posted/fait/paye/completed` → success ; `bloque/en_retard/failed/expired` → danger ; `en_cours/active/proposed` → accent ; `scheduled/attendu` → warning).

### 4. Migration des pages (toutes, pas un échantillon)

Pour chaque page sous `app/**` et chaque composant sous `components/**` :
- `.glass-card` → `GlassCard` (ou classe `.glass` quand il n'y a pas de titre).
- `page-head` / `section-head` → `SectionHeader` (eyebrow = section : "Business OS", "Life", "Content Factory").
- `.kpis` / `metric-card.tsx` → `KPIBar` (label, value, delta, href).
- inputs/selects/textarea → classe `field`, libellés → `label`.
- boutons → `glass-control` (+ `text-accent` pour le primaire), jamais de bleu codé en dur.
- tous les graphes Recharts et **tous les composants Tremor** (`components/dashboard.tsx`, `analytics-intelligence.tsx`, `intelligence-dashboard.tsx`, `ui/metric-card.tsx`) → Recharts natif dans `.chart-frame` avec `ChartTooltip`, `CHART_GRID_PROPS`, `CHART_AXIS_PROPS`, couleurs `CHART_COLORS`. Retirer `@tremor/react` du `package.json` à la fin si plus importé nulle part.
- états vides → `EmptyState`, chargements → `Skeleton` / `.shimmer`, listes → `DataTable` + `.table-row`.
- Le kanban (`.board`, `.column`, `.idea`) garde sa structure mais prend `.glass` pour les colonnes, tokens pour tout le reste.
- Lifesium : `/character` = portrait dans `GlassCard glow`, barre d'XP sur `--accent`, points par domaine en `KPIBar`, rivaux en `GlassCard` ton danger ; `/missions` cartes `.glass` avec `StatusBadge` ; `MissionTitleCard` reste le seul endroit avec une typo display (inchangé).

Ordre : shell → `/today` → Business OS (`/clients`, `/tasks`, `/projects`, `/revenue`, `/alerts`, `/agenda`) → Lifesium → Content Factory. Commit après chaque bloc.

### 5. Vérification

1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts.
2. `grep -rn "3b82f6\|59,130,246\|glass-card\|@tremor" app components lib` → **0 résultat**. `grep -c ":root" app/globals.css` → 1.
3. Dans le navigateur sur `/today` : `getComputedStyle(document.documentElement).getPropertyValue('--accent')` = `#cfe6ff`, `--bg-base` = `#000000`, `getComputedStyle(document.body).fontFamily` contient Geist.
4. Capture d'écran côte à côte `/today` Factory vs `/dashboard` Skynet : même sidebar flottante, même header, mêmes cartes, mêmes tooltips de graphe. Déposer les deux captures dans `design-reference/screenshots/`.
5. Mobile 390px : sidebar off-canvas, pas de scroll horizontal, bouton Capture accessible.
6. `git status` avant commit : pas de `.env*`, pas de `.next-*`.

Commit final : `feat(ui): port Skynet design system (shell, glass, fields, charts) across Factory, Business OS and Lifesium`.

## Hors scope
Nouvelles fonctionnalités, tables, routes API, changement de vocabulaire ou de routes, chat agent Skynet, portail client.
