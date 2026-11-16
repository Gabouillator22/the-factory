# LOT 24 — Build de nuit : L.Y.F.E terminé, sécurisé, rapide, déployable

Ce document est le **contrat d'un build autonome de nuit**. Lis-le en entier, puis exécute-le de bout en bout sans poser de question. Gabriel dort. Au réveil il doit trouver une application **finie, vérifiée, capturée en images, avec un rapport honnête**, pas une liste de TODO.

## 0. Règles du run de nuit

1. **Autonomie.** Ne pose aucune question. Quand un choix est ambigu, prends la décision raisonnable, écris-la dans `DECISIONS.md` (date, choix, raison). Quand un identifiant manque (clé Google, clés VAPID, client Spotify, jeton Telegram), construis la fonction **derrière une variable d'environnement avec un état "non connecté" propre**, jamais un crash, et liste l'action dans `MORNING-CHECKLIST.md`.
2. **Ordre.** Phases N0 à N9 dans l'ordre. Une phase = un commit (`feat(lyfe): …`). À la fin de chaque phase : `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run lifesium:selftest` verts. Si une phase échoue deux fois, annule-la proprement, note-le dans `MORNING-CHECKLIST.md`, passe à la suivante.
3. **Interdits.** Ne lis, n'affiche, ne copie ni ne modifie jamais `.env*` ni une valeur secrète (tu peux tester la **présence** d'une variable, jamais sa valeur). Jamais `prisma db push` ni `prisma migrate` (migrations = scripts idempotents `migration/*.js` via `migration/_db.js`, erreurs visibles, puis schéma Prisma à la main et `npx prisma generate`). Jamais de lecture ni d'écriture d'une table `nerve_*`, jamais de RLS ni d'ALTER sur elles. Aucune commande destructrice sur la base. Aucune suggestion d'IA exécutée sans confirmation de Gabriel.
4. **Budget pendant le run.** Les tests mockent le LLM. Aucune génération d'image réelle sans `LIFESIUM_ART_MONTHLY_CAP_USD` défini ; sinon `--dry-run` seulement. Appels vision et LLM de test : 0 en réel.
5. **Vérifie les faits externes dans la documentation officielle avant de coder** (Spotify Web API et Web Playback SDK, Google Maps JS et Places New, Supabase Realtime et RLS, Render, Web Push, Badging API). Écris les URLs consultées et les écarts dans `DECISIONS.md`. Ne te fie pas à ta mémoire pour les quotas, scopes, tarifs et restrictions : ils changent.
6. **Honnêteté.** Le rapport final dit ce qui marche, ce qui est en repli, ce qui n'a pas pu être testé et pourquoi. Aucune case cochée sans preuve (capture, sortie de test, mesure).
7. **Langue de l'interface : anglais.** Textes système informatifs, jamais de menace de perte. Personnages crus sur le comportement, jamais sur la personne.

## 1. À lire d'abord (dans cet ordre)
`CLAUDE.md`, `AGENTS.md`, `FACTORY-PROMPT-LOT23-GAME-DNA.md` (le plus important : carte Google, autonomie, auto-test, argent, analyste, campagne), `LOT21`, `LOT22`, `prompts/lifesium/player-profile.md`, `prompts/lifesium/narrative-arc.md`, `prompts/lifesium/agents/*.md`, `migration/data/lifesium-content.json`, `migration/data/lifesium-campaign.json`, `design-reference/` (roster, mood, `gta-v-mechanics.md`). En cas de conflit : ce LOT 24 prime pour le calendrier et la sécurité, LOT23 pour la mécanique de jeu.

## 2. État du dépôt à la veille du run (faits)
- **Fait par Claude le 17/11** : PWA (`app/manifest.ts`, `public/sw.js`, `public/offline.html`, `public/icons/*`, `components/pwa-register.tsx`), notifications push serveur (`lib/lifesium/push.ts`, `app/api/lifesium/push/*`, cron `lifesium-push` chaque minute, heures calmes 21:00 à 06:00, bouton d'activation dans Settings), marque **L.Y.F.E** (wordmark à points animés, tagline), échelle de polices, navigation latérale façon liste GTA (flèches, ligne sélectionnée blanche), animations de l'écran principal, graphes aux dégradés néon, HUD déplacé dans l'en-tête, compteur animé. Package `web-push` ajouté.
- **En cours chez Codex, cassé** : `tsc` signale des erreurs liées au travail de carte (`lifePlace`, `mapType`, `placeId`, `regionKey` absents du client Prisma) et à l'enum de type de mission. **N0 les corrige en premier.**
- **Aucune authentification.** `app/login/page.tsx` redirige vers `/`, pas de `middleware.ts`, pas de session. L'app est ouverte à quiconque atteint le port. **Déployer en l'état exposerait finances, corps, photos et routes LLM.** N1 est donc bloquant pour tout déploiement.
- Pas de `zod`, de Playwright ni d'en-têtes de sécurité dans `next.config.mjs`.
- La page `/today` fait une douzaine de requêtes SWR séparées.
- Les notifications de mission affichent un texte générique ("Mission proposed / Your next update is ready"), trois fois identique.
- Les tuiles de personnages (`public/cast/*.jpg`) sont de **faible résolution** (recadrées d'une planche de 1672 px) : floues dès qu'on les agrandit.
- `/finance` et `/body` répondent mais leurs tables (`life_bank_*`, `life_expenses`, `life_body_metrics`) n'existent pas (LOT23 P3).

## N0. Base verte
1. `npx prisma generate`, corriger les erreurs `tsc`, normaliser `life_missions.type` (enum minuscule, LOT23 P0-A), faire passer `npm run build`.
2. Exécuter et valider les migrations de LOT23 P0-A (lieux, régions, `place_id`, `map_type`, clé et règles des habitudes). Supprimer `HABIT_KEYS` de `story.ts`.
3. Créer `npm run lifesium:selftest` et `npm run lifesium:doctor` (LOT23 P0-D).
4. Corriger le texte générique des notifications : titre = `Donneur · titre de la mission`, message = première phrase du brief ; dédoublonner par `kind + entité`.
**Sortie** : build, boundary et auto-test verts.

## N1. SÉCURITÉ (avant toute exposition publique)
1. **Authentification mono-utilisateur.** Session par cookie signé (`httpOnly`, `secure`, `sameSite=lax`, durée 30 jours glissants), mot de passe vérifié contre `ADMIN_PASSWORD_HASH` (bcrypt, comme SKYNET), page `/login` réelle, déconnexion, verrouillage progressif après 5 échecs (backoff). `middleware.ts` protège **toutes** les pages et **tous** les `/api/*` sauf : `/login`, `/api/auth/*`, `/api/cron/*` (jeton `CRON_SECRET` en `Authorization: Bearer`, comparaison en temps constant), `/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/icons/*`, `/_next/*`, `/api/health`. Sans variables d'authentification définies, l'app **refuse de démarrer en production** (en dev local, avertissement clair).
2. **Validation d'entrée.** Ajouter `zod`. Chaque route qui lit un corps ou des paramètres valide un schéma ; aucune route n'accepte `xp`, `points`, `verified`, `day`, `taken_at`, `cash` depuis le client (invariant de LOT17, à tester par grep et par test).
3. **Limitation de débit** (mémoire process ou table) sur les routes coûteuses : LLM, vision, images, chat, analyste, Places, upload. Plafonds par heure et par jour, 429 propre.
4. **En-têtes** dans `next.config.mjs` : CSP stricte compatible Google Maps, Spotify, Cloudinary, Open-Meteo et X embeds (liste blanche explicite, pas de `*`), `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (caméra et géolocalisation limitées à l'origine), HSTS en production. Origine vérifiée (`Origin`/`Host`) sur toute requête qui modifie l'état (protection CSRF).
5. **Entrées externes.** Les récupérateurs (newsroom, ICS, flux) passent par une fonction `safeFetch` : HTTPS seulement, refus des IP privées et locales (anti-SSRF), délai et taille maximums, redirections limitées.
6. **Uploads et photos.** `app/api/upload/sign` : types MIME et taille limités, dossier fixe, signature courte. **Images privées** (livraison authentifiée), jamais publiques. EXIF supprimé sauf position quand la mission l'exige. Pas de photo d'une autre personne analysée ni conservée au-delà du fichier.
7. **Base.** Script `migration/lock-factory-rls.js` : active RLS **sans politique** et révoque les droits `anon` et `authenticated` sur **toutes les tables listées dans `db/factory-tables.json` uniquement** (l'API de données Supabase expose `public` par défaut). Ne touche jamais une table `nerve_*`. Prisma se connecte avec un rôle serveur et n'est pas affecté. Vérifier qu'un appel REST anonyme échoue.
8. **Secrets.** Scanner le dépôt et l'historique git à la recherche de clés (`gitleaks` ou équivalent), `.env*` jamais suivi, journaux sans valeurs secrètes ni corps de requête sensibles, `npm audit` (corriger les failles hautes et critiques ou les documenter), dépendances inutiles retirées.
9. `SECURITY.md` : modèle de menace court, ce qui est protégé et comment, rotation des clés, procédure en cas de fuite. `GET /api/health` public : `{ok, version}` sans détail.
**Sortie** : un test automatisé prouve que chaque route API répond 401 sans session (hors liste blanche) ; capture du login ; rapport `review/security.md` avec les résultats.

## N2. Couche live, performance, hors-ligne
1. **Flux temps réel** : `GET /api/lifesium/stream` (Server-Sent Events, authentifié, rappel automatique, battement de cœur 25 s) qui pousse `notification`, `mission`, `chatter`, `hud`, `pulse`, `spotify` quand ils changent (curseurs en base côté serveur, pas de LISTEN/NOTIFY car le pooler Supabase ne le supporte pas). Hook `useLiveStream()` qui invalide les clés SWR concernées ; repli sur l'interrogation actuelle si le flux tombe. Option Supabase Realtime (Broadcast) seulement si Render passe à plusieurs instances ; sinon documenter pourquoi SSE suffit.
2. **Un seul appel pour `/today`** : `GET /api/lifesium/today` agrège les ~12 requêtes actuelles. Idem `/character` et `/chapters`. Index de base sur les colonnes filtrées (`created_at`, `status`, `day`, `domain`).
3. **Découpage** : imports dynamiques pour la carte, Recharts, le visualiseur d'images, le lecteur Spotify ; `next/image` avec `sizes` et AVIF ou WebP ; polices `display: swap`.
4. **Budgets** (mesurés, sur mobile 4G simulée) : LCP < 2,5 s et CLS < 0,05 sur `/today`, JS initial < 250 Ko gzip par route hors carte, p95 des API chaudes < 300 ms, zéro requête en N+1 (relever les compteurs de requêtes Prisma).
5. **Hors-ligne** : file d'attente locale (IndexedDB) pour les captures et les logs d'habitudes faits sans réseau, synchronisés au retour (Background Sync quand disponible, sinon à la reconnexion), état visible "Queued · 3". Le service worker ne met jamais en cache le code ni les réponses d'API.
6. **Badge d'application** : `navigator.setAppBadge(unread)` et reset à la lecture, quand supporté.
**Sortie** : `review/speed.md` avec les mesures avant et après, la liste des gains, et ce qui reste au-dessus du budget.

## N3. Interface finie
### N3-1. Marque, polices, mouvement (vérification de ce qui a été fait)
Valider visuellement chaque page : wordmark L.Y.F.E, échelle `--fs-*` (corps 15 px minimum, aucun texte sous 12 px, contraste ≥ 4,5:1), Anton upright en titres, Geist en interface, mono pour les données. Un seul moment d'animation par événement, `prefers-reduced-motion` respecté partout. Corriger les écarts trouvés.

### N3-2. Menu GTA (système réutilisable)
Étendre `components/gta/gta-menu.tsx` en `GtaList` (flèches ↑ ↓, Entrée, Échap, ← → ou Q E pour les onglets, Home/End, type-ahead), ligne sélectionnée blanche texte sombre, bandeau d'en-tête, **panneau de détail avec barres de stats**, son d'interface discret (option), piège de focus, rôles ARIA `listbox`/`option`. Utilisé pour : boutique Customs, sélecteur de missions sur `/missions`, sélecteur de mode, sections de Settings › Game. Plus le **menu d'interaction rapide** (touche `M`, bouton dans l'en-tête sur mobile) : Log water, Start a focus block, Capture, Log weight, Add expense, Call the Mentor, Stand down. Une feuille d'aide `?` liste les raccourcis. La sidebar garde la navigation par flèches déjà posée.

### N3-3. Recherche v2 (⌘K)
Palette unique : missions, tâches, clients, projets, lieux, personnages, captures, habitudes, pièces, actualités, objectifs, chapitres, **plus des actions** ("log water", "new task", "open map"). `GET /api/search?q=` renvoie des résultats groupés et limités (trigrammes Postgres ou index côté serveur), récents en tête, navigation clavier, style GTA, réponse < 150 ms. Aucune donnée d'un autre périmètre (jamais `nerve_*`).

### N3-4. Visualiseur d'images et contrôle du zoom
- `components/image-viewer.tsx` : lightbox plein écran, **zoom 1× à 5×** (molette, pincement, double clic ou double tap, touches `+`/`-`/`0`), déplacement, flèches pour passer à l'image suivante, Échap, accessible. Pour les captures : panneau à droite avec ce que la vision a validé, l'heure serveur, la position, les liens vers la mission et l'habitude. Utilisé par `/captures`, `/history`, les fiches de mission, les portraits.
- **Audit des images** (script `scripts/audit-images.ts`, Playwright) : pour chaque image affichée, taille native contre taille rendue ; signaler tout agrandissement > 1,3×, tout recadrage qui coupe un visage (`object-position` à `50% 20%` pour les visages), tout ratio déformé. Résultat dans `review/images.md`. Pour les tuiles de personnages floues : n'afficher qu'à une taille compatible avec la source, et proposer dans le rapport un agrandisseur d'image classique appliqué **uniquement aux tuiles fournies par Gabriel** (aucune nouvelle génération de ressemblance d'une personne réelle).

### N3-5. Centre de notifications
Panneau groupé par jour et par personnage, titres réels (voir N0), filtres All / Cast / Business / System, "Mark all read", report 1 h, **réglages par type** (son, push, Telegram, muet) et heures calmes éditables (21:00 à 06:00 par défaut) dans Settings, liens profonds, badge d'application. Pile GTA : au plus 3 cartes, jamais d'empilement de doublons.

### N3-6. Installation et finition app
Parcours d'installation (invite `beforeinstallprompt`, instructions iPhone), toast "Update ready" quand un nouveau service worker est prêt, mode `standalone` (pas de bouton Back), zones sûres, cibles tactiles 44 px, écran hors-ligne soigné. Vérifier : manifeste valide, icônes, `maskable`, Lighthouse PWA.

## N4. Mon personnage (`/character`, fiche à la GTA)
Hero : portrait (ou splash du rang) en fond, médaillon, **codename**, rang, niveau, barre d'XP animée, titre porté. Corps de page :
- **Trois modes** (Architect, Athlete, Vanguard) : XP de mode, jauge de capacité spéciale (Lockdown, Overdrive, Red Line), état et recharge.
- **Huit stats** (Endurance, Strength, Precision, Discipline, Vision, Volume, Calm, Flow) en barres avec titre de palier et delta 7 jours, calculées du registre.
- **Records** (`life_records`) avec valeur, date, record à battre ; **badges** (grille, verrouillés en silhouette avec condition) ; **indice de complétion** de campagne ; **portefeuille de points** et accès à la boutique Customs ; perks ; planque courante et suivante ; carte de régions complétées ; série du protocole du matin et meilleure série.
- **Changer de portrait** : téléversement avec recadrage et zoom (réutilise le visualiseur), prévisualisation du médaillon et de la carte.
- Rivaux avec leurs tuiles, score 7 jours contre le tien.
Source : un seul `GET /api/lifesium/character/sheet`. États vides dessinés, jamais de chiffre inventé.

## N5. Chapitres (`/chapters`)
Frise des campagnes (Operation Blackwater, Operation Leverage) et des chapitres avec dates ; **chapitre courant en héros** (art, thème, KPIs avec progression réelle, boss et sa barre de vie) ; missions hebdo nommées de la semaine ; heists avec leurs quatre étapes et leur choix Smart ou Loud ; missions d'histoire (verrouillées, disponibles, terminées) avec preuve attendue ; chapitres archivés sans XP en lecture seule ; rejouer pour une médaille. **Title card** plein écran au début de chaque chapitre ("CHAPTER 4 — HARDPOINT"), une fois. Lien depuis le HUD, le brief du matin et `/character`.

## N6. Chat intégré (équipe et agents)
- Tables `life_chat_threads` (`key` = personnage ou `alfred`, `last_message_at`, `unread`), `life_chat_messages` (`role` `user|character|system`, `content`, `attachments` JSONB : mission, capture, lieu, proposition, `created_at`). Append-only.
- **Fenêtre de chat façon GTA** : liste de contacts à gauche avec visage, nom, aperçu et badge ; fil à droite (bulles `.glass`, nom en display, heure en mono, indicateur "typing", cartes de proposition avec Accept / Dismiss, pièces jointes cliquables). Disponible en page `/chat`, en panneau dans le téléphone, et ouvrable par `C`. Notification et badge à chaque message de personnage.
- **Réponses** par `callLlm` (OpenAI) : prompt = bible du personnage + `player-profile.md` + 20 derniers messages + un **résumé de données** (jamais le contenu brut des tables) ; sortie JSON `{reply, proposals[]}` ; les propositions (mission, tâche, dépense planifiée, heist) ne s'exécutent **qu'après un clic de Gabriel**. Limite 30 messages par heure, budget quotidien, repli poli si le budget est atteint.
- Les personnages inspirés de figures réelles parlent "dans l'esprit" de leurs cadres publics, **ne prétendent jamais être la personne**, aucun conseil médical, financier ou juridique, refus clair des demandes hors périmètre. Alfred (agent personnel existant) y figure comme contact et garde ses capacités.
- Le pont WhatsApp reste **hors périmètre** (risque de conditions d'utilisation et d'envoi au nom de Gabriel).

## N7. Hub des agents (`/agents`)
Une page : liste des agents (director, mission-writer, chatter, vision, analyst, newsroom, art, pulse, Alfred, chat) avec statut, dernier passage, dernière erreur, coût du mois, plafond, modèle lié, **interrupteur individuel**, **Run now** (avec confirmation), journal des 50 derniers appels (entrée résumée, sortie, tokens, durée) depuis `agent_runs`. Jauge de budget mensuel global (≤ 20 $) et par agent. L'interrupteur d'autonomie existant coupe tous les agents. Lien vers les insights de l'analyste et leur état (new, accepted, dismissed). Santé du pulse et du scheduler (LOT23 P0-C).

## N8. Lecteur Spotify avec mon compte
**Contraintes réelles à respecter (à vérifier dans la doc Spotify au build)** : le lecteur web `open.spotify.com` **ne peut pas être intégré en iframe**. Trois niveaux, du plus simple au plus complet :
1. **Embed iFrame officiel** (aucune connexion) pour les playlists des stations : lecture complète si Gabriel est connecté à Spotify dans ce navigateur, extraits sinon. C'est le repli permanent.
2. **Télécommande** (Web API, OAuth PKCE) : affiche le titre en cours, la pochette, la progression, les appareils, et contrôle lecture, pause, suivant, volume et changement d'appareil sur **l'application Spotify de Gabriel** (téléphone ou ordinateur). C'est le mode qui marche **partout, y compris sur iPhone**.
3. **Appareil navigateur** (Web Playback SDK) : le navigateur devient un appareil Spotify Connect. **Premium requis ; non pris en charge sur les navigateurs mobiles** ; donc réservé à l'ordinateur (Chrome, Edge), sinon on retombe sur la télécommande.
Implémentation : variable `SPOTIFY_CLIENT_ID` (PKCE, pas de secret client), URI de redirection `/api/spotify/callback`, scopes minimaux (`streaming`, `user-read-email`, `user-read-private`, `user-read-playback-state`, `user-modify-playback-state`, `user-read-currently-playing`), jetons **chiffrés côté serveur** (AES-GCM avec `APP_SECRET`, jamais dans le navigateur ni les journaux), rafraîchissement automatique, déconnexion qui supprime les jetons. Gabriel doit créer l'application Spotify développeur (mode développement, son seul compte) : le noter dans `MORNING-CHECKLIST.md` avec les étapes exactes.
UI : **une fenêtre "Player"** ancrée en bas de l'écran et en page `/radio` : pochette, titre, artiste, barre de progression, contrôles, sélecteur d'appareil, volume, **puces des stations** (playlist par personnage, éditable dans Settings), titre en cours dans le HUD, baisse automatique du volume pendant un appel entrant ou un overlay puis retour. Si Spotify n'est pas connecté : bouton "Connect Spotify" et l'embed du niveau 1. Aucune erreur visible quand le compte est déconnecté ou Premium absent : message clair et repli.

## N9. Déploiement Render + Supabase, puis revue complète
### N9-1. Déploiement
- `render.yaml` : **service web** (Next.js, `npm ci && npx prisma generate && npm run build`, `npm start`, région Singapour proche de Phuket et de Supabase, Node épinglé, check de santé `/api/health`) et **worker** (`node scripts/scheduler.js`). Déploiement automatique depuis la branche `main` d'un dépôt **privé**. Aucune migration automatique : elles restent des scripts manuels documentés.
- Supabase : URL **poolée** pour l'exécution et `DIRECT_URL` pour les migrations, SSL, mot de passe de rôle serveur fort, RLS verrouillé (N1-7), sauvegarde : export logique quotidien des tables Factory vers un stockage privé si configuré, sinon procédure manuelle dans `DEPLOY.md`. Séparer production et préproduction si Gabriel crée un second projet ; sinon documenter le risque.
- `DEPLOY.md` : variables d'environnement attendues (noms seulement, jamais les valeurs), ordre des opérations, retour arrière, domaine personnalisé et HTTPS, déploiement de prévisualisation **protégé** (jamais public).
- Test de fumée après déploiement : script `npm run smoke -- <url>` (login, `/today`, une capture, un pulse, une notification push de test).

### N9-2. Revue finale, preuves et rapport
1. **Playwright** (canal Chrome du système, sans téléchargement de navigateur) : script `npm run review` qui parcourt **toutes les routes** de la navigation, connecté, en **1440, 1024 et 390 px**, et enregistre les captures dans `design-reference/screenshots/review-<date>/<route>-<largeur>.png`. Inclure les états : vide, chargé, menu ouvert, visualiseur zoomé, chat ouvert, téléphone ouvert, overlay de mission, title card de chapitre, mode sombre de la carte.
2. **Accessibilité** : axe-core sur chaque route, zéro violation critique ou sérieuse restante ; navigation clavier complète de la sidebar, des menus, du chat et du visualiseur.
3. **Lighthouse** (mobile et ordinateur) sur `/today`, `/map`, `/character`, `/chat`, `/chapters` : performance, accessibilité, bonnes pratiques, PWA ; scores et corrections dans `review/lighthouse.md`.
4. **Sécurité** : `review/security.md` (résultats de N1, tests 401, scan de secrets, `npm audit`, CSP, RLS vérifiée par appel anonyme refusé).
5. **Vitesse** : `review/speed.md` (N2).
6. **Recherche** : `review/search.md` : 20 requêtes types (missions, lieux, personnages, actions) avec résultat attendu et obtenu, et le temps de réponse.
7. **Images et zoom** : `review/images.md` (N3-4).
8. **Cohérence du jeu** : auto-test vert ; 24 h de `life_pulse_runs` simulées ; chaque mission a un blip ; aucun message envoyé entre 21:00 et 06:00.
9. `REVIEW.md` (index) : tableau des pages avec statut (fini, repli, absent), problèmes trouvés et corrigés, problèmes ouverts classés par gravité, liens vers les captures.
10. **`MORNING-CHECKLIST.md`** : ce que Gabriel doit faire en 10 minutes, dans l'ordre : générer les clés VAPID (`npx web-push generate-vapid-keys`) et les mettre dans l'environnement, clé Google Maps (Maps JavaScript et Places New, restriction par référent), client Spotify, bot Telegram, mot de passe administrateur et son hash, confirmation des objectifs marqués "confirm", montants des dépenses récurrentes, réserve d'impôt avec son comptable, création du service Render.
11. Rapport final dans le dernier commit et en tête de `REVIEW.md` : ce qui est livré, ce qui ne l'est pas, pourquoi, et la liste des décisions prises (`DECISIONS.md`).

## Définition de "fini"
Tout est vrai en même temps : build, types, frontière de base et auto-test verts ; aucune route API accessible sans session (hors liste blanche) ; l'app s'installe comme application et envoie une notification de test ; la carte, les missions autonomes, le chat, le hub d'agents, le lecteur Spotify (ou son repli), la fiche personnage, les chapitres, la recherche, le visualiseur de zoom et le menu GTA sont utilisables au clavier et au doigt ; les budgets de vitesse sont tenus ou l'écart est expliqué ; les captures de revue existent pour chaque route et chaque largeur ; `MORNING-CHECKLIST.md` et `REVIEW.md` sont à jour.

## Hors périmètre
Pont WhatsApp, Hermes Village, assistant vocal Friday, stems audio adaptatifs, conseil fiscal, juridique ou médical, achat ou virement déclenché par l'app, publication automatique sur un réseau social.
