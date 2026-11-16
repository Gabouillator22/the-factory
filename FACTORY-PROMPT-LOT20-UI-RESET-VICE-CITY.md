# LOT 20 — Reset UI : retour au noir Skynet, Vice City fait correctement, pages manquantes

## 0. Constat (captures du 17/11, port 3001)

1. **Le commit `63c3e92` "Restyle Lifesium with violet dashboard" a détruit la DA.** `app/vice-city-theme.css` force `--bg-base:#faf7ff`, `--accent:#7143b6`, `color-scheme: light`, cartes blanches, texte violet. Résultat : une app **claire lavande**, l'opposé de Skynet. "Vice City" ne veut pas dire pastel : la palette coucher de soleil vit **dans les images et quelques accents lumineux sur fond noir**, jamais dans le chrome.
2. **11 fichiers CSS importés dans `app/layout.tsx`** (`globals`, `gta-layer`, `fixes`, `mobile-menu`, `production`, `script-studio`, `ux`, `studio-theme`, `automation`, `black-theme`, `vice-city-theme`) qui se surchargent les uns les autres. Impossible de garantir une DA dans ces conditions.
3. **Les pages Lifesium (`/character`, `/cast`, `/missions`, `/habits`, `/captures`) ne sont pas dans le shell** : pas de sidebar, pas de header, titre en serif, cartes en dégradé gris. `components/lifesium-page.tsx` utilise son propre `Shell` au lieu de `FactoryShell`.
4. **Aucun portrait** : `/cast` affiche des lettres. Aucun script de génération n'existe (`scripts/` ne contient ni `lifesium-portraits.ts` ni `gta-art.ts`), `seed-lifesium-cast.js` ne pose aucune `portrait_url`.
5. **HUD** : `Heat` affiche 5 étoiles pleines à 0 (`star < 0` dans `components/gta/hud.tsx`), cash `—`, pas de barre d'XP.
6. **`/today`** : hero violet "Own today." inutile, 4 KPI à zéro, deux graphes aux couleurs codées en dur (`#e8def3`, `#675a78`, `#fff`), rien de la vie (streaks, missions du jour visibles seulement sous le pli, pas de cast, pas de rivaux, pas de corps, pas d'argent). Ce n'est pas un tableau de bord principal.
7. **`/agenda`** : un champ "Add an event" et "Nothing here yet". Pas de calendrier.
8. **`/map`, `/news`, `/revenue`, `/dashboard` → 404.** Pas de cloche de notifications dans le header (le `Bell` n'est utilisé que comme icône de nav).

## 1. Règles non négociables de ce LOT

- **Fond noir `#000000`, accent `#cfe6ff`, Geist.** `vice-city-theme.css` est supprimé. Toute règle `color-scheme: light`, tout fond clair, tout hex codé dans un `.tsx` est une erreur de build de ce LOT.
- **Vice City = images + lumière, pas chrome.** Autorisé : (a) les images générées (portraits, splashes, planques) en palette coucher de soleil ; (b) un **halo** radial très faible en haut de page (`rgba(255,120,180,.06)` + `rgba(255,170,80,.04)`, 2 couleurs, jamais plus de 8 % d'opacité) ; (c) une **ligne de dégradé** 1 px sur le bord supérieur des `GlassCard` de la section LIFE uniquement (`linear-gradient(90deg, #ff7bb0, #ffb86b, #cfe6ff)`, opacité .55). Interdit : fonds colorés, texte violet, boutons roses, cartes blanches.
- **Un seul fichier de thème.** `app/globals.css` contient les tokens et le système Skynet ; `app/black-theme.css` la couche finale ; `app/gta-layer.css` les overlays/HUD/téléphone. Les 8 autres fichiers CSS sont **fusionnés** dans `globals.css` (sections commentées), réécrits sur les tokens, puis supprimés. `app/layout.tsx` importe exactement 3 CSS, dans cet ordre.
- Toutes les pages, Lifesium comprises, passent par `FactoryShell`.
- Règles repo inchangées (migrations via `migration/_db.js`, zéro `nerve_*`, `npm run db:check-boundary`, `callLlm`, Higgsfield via `lib/higgsfield/cli.ts`, UI en anglais).

## 2. Étapes

### A. Reset (commit 1)

1. `git revert 63c3e92` (ou suppression manuelle équivalente de `vice-city-theme.css`, du hero "Own today.", des couleurs en dur dans `app/today/page.tsx`, du `theme` light dans `app/api/settings/route.ts` et `components/settings-panel.tsx`).
2. Fusion des CSS en 3 fichiers (règle ci-dessus). `grep -rn "#[0-9a-fA-F]\{6\}" app components --include=*.tsx` → 0 hex dans les TSX hors `design-reference/`.
3. `components/lifesium-page.tsx` : supprimer le `Shell` local ; chaque page Lifesium rend `<FactoryShell title=…>` avec `SectionHeader` (eyebrow "Life") et `GlassCard`. Vérifier sidebar + header + HUD sur les 5 pages.
4. HUD : `heat` calculé côté serveur (`GET /api/lifesium/hud`, paliers `[0,3,7,12,20,30]` sur `life_rival_events` 7 jours) et étoiles `star < heat` ; barre d'XP `xp / xp_to_next` sur `--accent` ; cash `—` seulement si aucun compte.
5. Build + boundary verts. Capture `/today` et `/character` dans `design-reference/screenshots/after-reset/`.

### B. Portraits et art (commit 2)

**Les portraits existent déjà.** `public/cast/` contient 32 tuiles découpées des planches de Gabriel (`<key>.jpg` = tuile complète avec son libellé imprimé ; `<key>-face.jpg` = visage 320×320 ; `player.jpg` = portrait par défaut du personnage). `migration/seed-lifesium-portraits.js` a posé `portrait_url` sur les 31 `life_cast` et sur `life_character`. **Ne pas lancer Higgsfield pour le cast.** Lire `public/cast/README.md`.

1. **Langage visuel de référence = les planches** (`design-reference/roster/`) : portrait cinéma plein cadre, ciel coucher de soleil, nom en **condensé italique blanc majuscule** (`--gta-display`, `font-style: italic`), icône ligne blanche 28 px à gauche du nom, sous-titre fin, une ligne de description, **séparateurs obliques** entre les tuiles (`clip-path: polygon(0 0, 100% 0, 97% 100%, 0 100%)` sur la tuile, chevauchement -14 px). Ce langage est **réservé aux personnages** (cast, character, rivals, appel, notifications) ; le reste du chrome reste Skynet.
2. `/cast` : **mosaïque façon planche**, pas une grille 3 colonnes : bandeau "Core companions" (8 tuiles larges, hauteur 300), bandeau "Life operators" (12 tuiles, hauteur 240) avec la colonne "Rivals" à droite (3 tuiles empilées), bandeau "The World" (8 tuiles, hauteur 200). Tuile = `<key>.jpg` en `object-fit: cover`, **sans ré-écrire le nom par-dessus** (il est imprimé dans l'image) ; sous la tuile, une ligne `.label` : affinité, paliers, "Unlock Lv N" ou cadenas, playlist. Verrouillé = `filter: grayscale(1) brightness(.4)` + cadenas. Clic → `/cast/[key]` (visage `-face.jpg` 96 px, bible courte, affinité, perks, missions données/complétées, "Tune in").
3. `/character` : `player.jpg` (ou `life_character.portrait_url` si Gabriel a uploadé une photo) en **fond de bandeau** 16:9 assombri 60 % hauteur 340, visage `player-face.jpg` 160 px en médaillon, codename, rank en condensé italique, barre d'XP ; dessous : stats San Andreas (LOT19 B2), `KPIBar` points par domaine, streaks, badges, **Rivals** = 3 tuiles `oldself/market/environment` avec score 7 j, planque courante + suivante.
4. Partout où un personnage apparaît (The Call, missions, notifications, appel entrant, nudges, HUD) : `<key>-face.jpg` en rond 40–56 px, nom en `.label`. Jamais une lettre.
5. Splashes de rang (7 images 16:9, LOT19 B3) : seule génération Higgsfield de ce LOT ; sans `HIGGSFIELD_*` en env → `/character` utilise `player.jpg` en fond, rien ne casse.
6. `/settings/cast` : remplacer une tuile par upload (Cloudinary) ; `life_character.portrait_url` par upload d'une photo perso.

### C. Tableau de bord principal `/today` (commit 3)

Une seule page qui montre **tout**, dans cet ordre, en `GlassCard` sur grille 12 colonnes :

| Ligne | Bloc | Source |
|---|---|---|
| 1 | **The Call** (8 col) : missions `proposed` du jour, portrait du donneur 56 px, titre en `--gta-display` 28 px, Accept/Decline inline | `/api/lifesium/missions?status=proposed` |
| 1 | **Character** (4 col) : portrait, rank, XP bar, heat, cash | `/api/lifesium/hud` + character |
| 2 | **Streaks today** (4 col) : 8 habitudes, coche/anneau, bouton Capture | `/api/lifesium/habits` |
| 2 | **Business today** (4 col) : tâches dues/en retard, calls du jour, alertes ouvertes, MRR | `/api/business` |
| 2 | **Body & Money** (4 col) : dernier poids / % MG vs objectif, solde total vs objectif, mini-sparklines | phase B LOT17 (états "Not tracked yet" propres sinon) |
| 3 | **Calendar strip** (8 col) : les 7 prochains jours en colonnes, événements `BizCalendarEvent` + missions avec `expires_at` + échéances tâches | `/api/business/calendar?from&to` |
| 3 | **Rivals** (4 col) : 3 portraits, score 7 j vs le tien, dernière taunt | `life_rival_scores` + events |
| 4 | **Activity** (6 col) : ledger `life_xp_events` des dernières 24 h | nouvelle route `/api/lifesium/activity` |
| 4 | **Content Factory** (6 col) : pièces à publier cette semaine, dernière publiée | existant |

Graphes : Recharts dans `.chart-frame` avec `ChartTooltip` et `CHART_*` (LOT18), couleurs uniquement `var(--chart-*)`. Toutes les cartes LIFE portent la ligne de dégradé Vice City (règle §1).

### D. Calendrier `/agenda` (commit 4)

- Vue **mois** et **semaine** (grille CSS maison, pas de dépendance lourde ; `date-fns` déjà disponible sinon l'ajouter). Sources fusionnées : `BizCalendarEvent`, échéances `BizTask.dueAt`, missions `expires_at`, logs d'habitudes (points), captures (points). Couleur par source via tokens (`--accent` business, `--success` habitudes, `--warning` missions, `--danger` retards).
- Création d'événement en modale `.glass` (`field`/`label`) : titre, date/heure (`date-control`), durée, lien client/tâche.
- **Google Calendar en lecture** : si `GOOGLE_CALENDAR_ICS_URL` est défini (URL ICS privée), import toutes les 15 min via la route cron `/api/cron/calendar-sync` (scheduler existant, `cronError()`), événements marqués `source = google`, non éditables. Absent → bandeau "Google Calendar not connected" dans `/settings`, rien ne casse.
- `/today` ligne 3 réutilise le même composant en mode "strip 7 jours".

### E. Notifications, carte, bulletin (commit 5)

1. **Cloche dans le header** (`FactoryShell`, `.top-actions`) : compteur non-lus, panneau `.glass` 380 px : onglets All / Cast / Business, lignes avec portrait du personnage quand `payload.giver_key` existe, marquage lu au clic, "Mark all read". Les kinds `level_up`, `mission_proposed`, `cast_call` déclenchent les overlays LOT19 (une seule fois).
2. `/map` et `/news` : spécification LOT19 phase C, inchangée. Ajouter les deux à la nav LIFE.
3. `/revenue` : page KPI business LOT16 (MRR, encaissé/attendu/en retard, par client, courbe 90 j) — elle avait été spécifiée et jamais construite.

### F. Vérification

1. `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary` verts.
2. `ls app/*.css` → `globals.css black-theme.css gta-layer.css` uniquement. `grep -c "color-scheme: light" app/*.css` → 0. Dans le navigateur, `getComputedStyle(document.body).backgroundColor` → `rgb(0, 0, 0)`, `--accent` → `#cfe6ff`.
3. Sidebar + header + HUD présents sur **toutes** les routes de la nav (script : fetch de chaque href, le HTML contient `glass-nav`).
4. `/cast` : mosaïque 3 bandeaux + colonne rivals, 31 tuiles, aucune lettre, aucun nom ré-écrit sur l'image ; `/character` : bandeau + médaillon ; visages ronds dans The Call, missions, cloche, appel. `grep -rn "name.slice(0,1)\|slice(0, 1)" components` → 0.
5. `/today` : les 9 blocs présents avec données réelles ou état vide explicite ; aucun hex dans le TSX.
6. `/agenda` : mois + semaine, création d'événement, ICS importé si env, sinon "not connected".
7. Cloche : notification non lue → compteur → panneau → lu. Overlay joué une fois.
8. Captures avant/après dans `design-reference/screenshots/` ; côte à côte avec `/dashboard` Skynet.
9. `git status` : pas de `.env*`, `.next-*`, pas de photo personnelle commitée (`LIFESIUM_SELF_PHOTO` pointe hors repo).

## Hors scope
OAuth Google Calendar (ICS suffit), mini-jeux, bureau virtuel, WhatsApp, TTS.
