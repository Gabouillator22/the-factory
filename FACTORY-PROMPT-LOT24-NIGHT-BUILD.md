# LOT 24 — Build de nuit : L.Y.F.E terminé, sécurisé, rapide, déployable

Ce document est le **contrat d'un build autonome de nuit**. Lis-le en entier, puis exécute-le de bout en bout sans poser de question. Gabriel dort. Au réveil il doit trouver une application **finie, vérifiée, capturée en images, avec un rapport honnête**, pas une liste de TODO.

## 0. Règles du run de nuit

1. **Autonomie.** Ne pose aucune question. Quand un choix est ambigu, prends la décision raisonnable, écris-la dans `DECISIONS.md` (date, choix, raison). Quand un identifiant manque (clé Google, clés VAPID, client Spotify, jeton Telegram), construis la fonction **derrière une variable d'environnement avec un état "non connecté" propre**, jamais un crash, et liste l'action dans `MORNING-CHECKLIST.md`.
2. **Ordre.** Phases N0 à N9 (avec N8b) dans l'ordre. Une phase = un commit (`feat(lyfe): …`). À la fin de chaque phase : `npx tsc --noEmit`, `npm run build`, `npm run db:check-boundary`, `npm run lifesium:selftest` verts. Si une phase échoue deux fois, annule-la proprement, note-le dans `MORNING-CHECKLIST.md`, passe à la suivante.
3. **Interdits.** Ne lis, n'affiche, ne copie ni ne modifie jamais `.env*` ni une valeur secrète (tu peux tester la **présence** d'une variable, jamais sa valeur). Jamais `prisma db push` ni `prisma migrate` (migrations = scripts idempotents `migration/*.js` via `migration/_db.js`, erreurs visibles, puis schéma Prisma à la main et `npx prisma generate`). Jamais de lecture ni d'écriture d'une table `nerve_*`, jamais de RLS ni d'ALTER sur elles. Aucune commande destructrice sur la base. Aucune suggestion d'IA exécutée sans confirmation de Gabriel.
4. **Budget pendant le run.** Les tests mockent le LLM. Aucune génération d'image réelle sans `LIFESIUM_ART_MONTHLY_CAP_USD` défini ; sinon `--dry-run` seulement. Appels vision et LLM de test : 0 en réel.
5. **Vérifie les faits externes dans la documentation officielle avant de coder** (Spotify Web API et Web Playback SDK, Google Maps JS et Places New, Supabase Realtime et RLS, Render, Web Push, Badging API). Écris les URLs consultées et les écarts dans `DECISIONS.md`. Ne te fie pas à ta mémoire pour les quotas, scopes, tarifs et restrictions : ils changent.
6. **Honnêteté.** Le rapport final dit ce qui marche, ce qui est en repli, ce qui n'a pas pu être testé et pourquoi. Aucune case cochée sans preuve (capture, sortie de test, mesure).
7. **Langue de l'interface : anglais.** Textes système informatifs, jamais de menace de perte. Personnages crus sur le comportement, jamais sur la personne.

## M. MOBILE-FIRST iPHONE (priorité absolue, s'applique à toutes les phases)

**Principe.** Gabriel sort son iPhone, et en 3 secondes il sait quoi faire, valide, photographie, et voit que tout est vivant. **Le téléphone est l'interface principale ; l'ordinateur est la version élargie.** Tout écran est conçu et revu à **390 px d'abord**, puis agrandi. La sidebar actuelle reste pour le bureau (≥ 1024 px) ; sur téléphone elle disparaît au profit d'une barre d'onglets. Minimaliste : **un écran = une action principale**, deux niveaux de profondeur au maximum, réglages cachés.

### M1. Navigation du pouce
- **Barre d'onglets en bas** (zone du pouce, zone sûre respectée) : **Today · Map · Capture (bouton central, grand) · Chat · Me**. Tout le reste (Business, Content, Agents, Settings, Archive) dans une feuille "More" qui monte du bas.
- Pages secondaires : chevron de retour en haut à gauche et geste de glissement depuis le bord (une app installée n'a **pas** de bouton retour du navigateur). Feuilles modales à points d'accroche (peek, moitié, plein) fermées par glissement vers le bas.
- **Pull-to-refresh** maison (une app installée n'a pas de rechargement), retour haptique visuel (pas d'API de vibration sur iOS : ne pas s'y fier), sons seulement après un geste de l'utilisateur.

### M2. Écran Today minimal (5 blocs maximum au-dessus du pli)
1. **Anneau de série** (protocole du matin et série du jour) et ligne de statut vivante : XP, cash, chaleur, météo, mise à jour "12 s ago".
2. **Checklist du jour** : les habitudes du moment (matin ou soir selon l'heure), **un tap valide** ; une habitude à preuve photo **ouvre l'appareil photo directement**.
3. **Top 3** de la journée (le plus facile d'abord) avec Accept, Done.
4. **Prochaine mission** en carte affiche (donneur, titre, distance, bouton "Show on map").
5. **Une ligne du cast** (dernier message) qui ouvre le chat.
Aucun graphique, aucun tableau sur Today mobile : les graphes vivent dans Me. Le reste du tableau de bord actuel passe derrière "More" ou des feuilles.

### M3. Capture, photos, preuves
- Le bouton central ouvre un écran **caméra d'abord** : `<input type="file" accept="image/*" capture="environment">` comme voie principale (fiable sur iPhone), `getUserMedia` seulement en amélioration. Choix rapide du type (repas, balance, salle, reçu, bureau, lieu) ou détection automatique par la vision.
- Réduction côté client avant envoi (JPEG 1024 px, orientation EXIF corrigée, **HEIC converti**), barre de progression, **file hors-ligne** (LOT24 N2-5), résultat de la vision dans une **feuille de confirmation** : ce que la photo valide, Confirm ou décocher. Pas plus de 3 taps du lancement à la validation.
- Les demandes de photo programmées (LOT23 P3-F) arrivent en notification et **ouvrent directement la caméra du bon type** (lien profond).

### M4. Carte sur iPhone
Carte plein écran avec **feuille inférieure** à points d'accroche pour la mission sélectionnée et la liste. Blips avec **zones de toucher de 44 px**, bouton "Locate me" visible, `gestureHandling: greedy` (un doigt déplace, pincement zoome, double tap zoome), légende repliée par défaut. Demande de géolocalisation **à un moment utile** avec explication d'une ligne. **Limite iOS à documenter** : pas de géolocalisation en arrière-plan dans une app installée ; check-in et suivi de ride ne fonctionnent qu'écran allumé (Wake Lock, à vérifier sur la version d'iOS ciblée) ; sinon capture d'un écran de montre ou d'appli sportive.

### M5. Chat façon iMessage
Fil plein écran, composeur **collé au clavier** (`visualViewport`, `100dvh`, zone sûre), champs à **16 px minimum** (sinon iOS zoome), réponses rapides, cartes de proposition à deux boutons, glissement pour revenir, badge de non-lus, **notification push à chaque message de personnage**. Le clavier ne doit jamais masquer le dernier message.

### M6. "Toujours vivant" sur iOS
- iOS **suspend** les connexions quand l'app passe en arrière-plan : sur `visibilitychange`, `pageshow` et `online`, **reconnecter le flux et rafraîchir immédiatement**. Le **push** est le vrai canal d'arrière-plan.
- **Démarrage à froid instantané** : persister le cache SWR (IndexedDB) et afficher le dernier état connu en moins de 300 ms, puis rafraîchir en silence. Squelettes, jamais d'écran blanc. Indicateur "Updated Ns ago".
- Mises à jour optimistes pour valider une habitude, accepter une mission, envoyer un message.

### M7. Particularités des apps installées sur iPhone (à traiter toutes)
`viewport-fit=cover`, `100dvh`, zones sûres haut et bas, barre d'état `black-translucent`, **écrans de démarrage** (`apple-touch-startup-image`), `touch-action: manipulation`, cibles 44 px, pas de sélection de texte sur le chrome de l'app, défilement sans rebond parasite. Les **raccourcis du manifeste sont ignorés par iOS** : prévoir des actions rapides dans l'app. **Push iOS** : seulement pour l'app ajoutée à l'écran d'accueil, permission demandée sur un geste, pas de push silencieux, badge via l'API de badge. Légèreté : éviter les flous `backdrop-filter` sur les longues listes, peu d'ombres, animations en `transform`/`opacity` uniquement, `Today` sous 150 Ko de JS gzip, polices auto-hébergées préchargées.

### M8. Liens profonds pour les Raccourcis iPhone
Fournir des URLs stables que Gabriel branche dans l'app Raccourcis (action "Ouvrir l'URL"), déclenchables depuis l'écran d'accueil, une automatisation de réveil ou le geste "Tap au dos" : `/capture?kind=scale|meal|gym|receipt|desk`, `/log/water`, `/today?focus=protocol`, `/map?mission=<id>`, `/chat/<personnage>`. Document `IPHONE.md` avec les URLs et les étapes en 6 lignes chacune (ex. "quand l'alarme de 06:00 s'arrête, ouvrir `/capture?kind=scale`").

### M9. Tests iPhone
Playwright avec le moteur **WebKit** et les profils iPhone (390×844 et 430×932), plus Chrome mobile ; les captures à 390 px sont la **référence principale** de la revue. Les fonctions qui exigent un vrai iPhone (push, caméra, géolocalisation, installation, Wake Lock) ne peuvent pas être testées en automatique : produire `review/iphone-checklist.md`, une liste de 12 vérifications que Gabriel fait en 10 minutes avec ce qu'il doit voir à chaque étape. Ne jamais déclarer ces fonctions "vérifiées" sans cette preuve.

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

## N8b. Serveur MCP : brancher Claude sur L.Y.F.E

Objectif : depuis Claude (Claude Code, Claude Desktop, claude.ai), Gabriel interroge et pilote son système en langage naturel : "qu'est-ce que j'ai aujourd'hui", "où en est mon objectif de poids", "quelles missions sont sur la carte", "propose-moi une mission d'acquisition". **Lecture d'abord, écriture seulement sous forme de propositions.**

### Transport et emplacement
- **MCP distant en HTTP "streamable", sans état, réponses JSON** : `app/api/mcp/route.ts`, avec le SDK TypeScript officiel (vérifier dans la doc le nom du paquet et la version stable actuelle avant de coder ; ne pas mélanger deux générations du SDK). Les outils appellent directement `lib/…` (pas de HTTP interne).
- **Mode local en plus** : `scripts/mcp-stdio.ts` (transport stdio) qui parle à l'API avec le même jeton, pour Claude Desktop sans exposer le serveur.
- Le middleware (N1) exempte `/api/mcp` du cookie de session, **mais impose son propre contrôle** : jeton porteur, HTTPS en production, validation de l'en-tête `Origin` contre le rebinding DNS, limitation de débit, journal d'audit.

### Authentification
1. **Jetons d'accès personnels** (obligatoires) : créés et révoqués dans Settings › Integrations › MCP, **affichés une seule fois**, stockés **hachés**, avec **portées** `read`, `finance`, `write`, un nom, une date d'expiration, la date du dernier usage. Utilisables avec `claude mcp add --transport http lyfe https://<domaine>/api/mcp --header "Authorization: Bearer <jeton>"`.
2. **OAuth 2.1** (autorisation avec PKCE, enregistrement dynamique de client) derrière la connexion administrateur, **pour les connecteurs distants de claude.ai et de Claude Desktop** : **vérifier dans la documentation officielle des connecteurs ce qui est exigé aujourd'hui** (type d'authentification accepté, URLs de redirection, découverte des métadonnées). Si c'est trop pour la nuit, livrer le niveau 1 et la procédure du niveau 2 dans `MORNING-CHECKLIST.md`, sans faire semblant.
Aucun secret dans les sorties, les journaux ou les messages d'erreur.

### Outils (préfixe `lyfe_`, noms d'action clairs, annotations `readOnlyHint`/`destructiveHint`/`idempotentHint`, schémas Zod, `structuredContent` et texte, pagination et plafond de taille)
**Lecture** (portée `read`) : `lyfe_get_brief` (brief du jour : Top 3, record à battre, météo et mer, bounty), `lyfe_get_today`, `lyfe_list_missions` (statut, type, lieu), `lyfe_get_map` (blips et régions), `lyfe_get_habits` (état du jour, séries, protocoles), `lyfe_get_character` (rang, modes, stats, records, badges), `lyfe_get_chapter` (campagne, chapitre, boss, missions hebdo, heists), `lyfe_get_goals` (trajectoires), `lyfe_list_tasks`, `lyfe_list_clients`, `lyfe_get_pipeline`, `lyfe_get_body` (poids, masse grasse, tendances), `lyfe_get_history` (frise filtrée), `lyfe_list_insights` (analyste), `lyfe_get_news`, `lyfe_search` (même moteur que ⌘K).
**Finance** (portée `finance`, séparée) : `lyfe_get_finance_summary` (soldes en devise de base, safe to spend, prévision 90 jours, dépenses du mois contre plafonds).
**Écriture = propositions seulement** (portée `write`) : `lyfe_propose_mission`, `lyfe_propose_task`, `lyfe_propose_goal`, `lyfe_add_note` (note libre sur une habitude ou un jour, **jamais une preuve**), `lyfe_ask_character` (message au chat d'un personnage ou d'Alfred, réponse dans le fil). Chaque proposition arrive dans l'app avec le tag "from Claude" et **attend un Accept de Gabriel**. **Aucun outil ne peut** attribuer de l'XP ou des points, marquer `verified`, valider une habitude, écrire une capture, un paiement, un solde, ni dépenser. Même invariant que le reste du système : le client n'envoie jamais `xp`, `points`, `verified`, `day`, `taken_at`, `cash`.
**Ressources** : `lyfe://brief/today`, `lyfe://campaign/current`, `lyfe://profile` (le profil du joueur). **Prompts** : `morning_review`, `weekly_review`, `acquisition_check` (compare conversations, appels et propositions à l'objectif et dit la vérité).

### Sécurité et vie privée
Table `life_mcp_calls` (outil, jeton, portée, durée, taille, statut, jamais les arguments sensibles en clair) et page d'audit dans Settings. Les sorties sont **des résumés**, pas des vidages de tables ; les photos ne sont jamais renvoyées, seulement leur lecture validée. Limite 60 appels par minute et par jeton. `lyfe_get_finance_summary` invisible sans la portée `finance`. Désactivable d'un interrupteur ; l'interrupteur d'autonomie ne le coupe pas mais le plafond de budget des agents s'applique aux outils qui appellent un LLM. Tests : un jeton `read` ne peut pas appeler un outil `write` ni `finance` (403), un jeton expiré ou révoqué est refusé, une requête sans jeton ou avec mauvaise origine est refusée, un appel depuis un autre domaine est refusé.

### Vérification
Un **fichier d'évaluation** `mcp/evaluation.xml` de 10 questions en lecture seule, indépendantes et vérifiables, rejouées sur les **données de test de l'auto-test** (pas sur les vraies données) ; l'inspecteur MCP officiel liste les outils sans erreur ; une session réelle de Claude Code répond correctement à 5 questions. `mcp/README.md` : l'URL, comment créer un jeton, les trois commandes de connexion (Claude Code, Claude Desktop en stdio, connecteur distant), et la liste des outils avec leur portée.

## N9. Déploiement Render + Supabase, puis revue complète
### N9-1. Déploiement
- `render.yaml` : **service web** (Next.js, `npm ci && npx prisma generate && npm run build`, `npm start`, région Singapour proche de Phuket et de Supabase, Node épinglé, check de santé `/api/health`) et **worker** (`node scripts/scheduler.js`). Déploiement automatique depuis la branche `main` d'un dépôt **privé**. Aucune migration automatique : elles restent des scripts manuels documentés.
- Supabase : URL **poolée** pour l'exécution et `DIRECT_URL` pour les migrations, SSL, mot de passe de rôle serveur fort, RLS verrouillé (N1-7), sauvegarde : export logique quotidien des tables Factory vers un stockage privé si configuré, sinon procédure manuelle dans `DEPLOY.md`. Séparer production et préproduction si Gabriel crée un second projet ; sinon documenter le risque.
- `DEPLOY.md` : variables d'environnement attendues (noms seulement, jamais les valeurs), ordre des opérations, retour arrière, domaine personnalisé et HTTPS, déploiement de prévisualisation **protégé** (jamais public).
- Test de fumée après déploiement : script `npm run smoke -- <url>` (login, `/today`, une capture, un pulse, une notification push de test).

### N9-2. Revue finale, preuves et rapport
1. **Playwright** (canal Chrome du système, sans téléchargement de navigateur) : script `npm run review` qui parcourt **toutes les routes** de la navigation, connecté, en **390 px (référence principale), 430 px, 1024 et 1440 px**, et enregistre les captures dans `design-reference/screenshots/review-<date>/<route>-<largeur>.png`. Inclure les états : vide, chargé, menu ouvert, visualiseur zoomé, chat ouvert, téléphone ouvert, overlay de mission, title card de chapitre, mode sombre de la carte.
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
Tout est vrai en même temps : l'app est **utilisable à une main sur iPhone** (Today minimal, validation d'une habitude en un tap, capture en 3 taps, carte avec feuille inférieure, chat sous le clavier, démarrage à froid < 300 ms, rattrapage immédiat à la reprise) et `review/iphone-checklist.md` est prêt ; build, types, frontière de base et auto-test verts ; aucune route API accessible sans session (hors liste blanche) ; l'app s'installe comme application et envoie une notification de test ; la carte, les missions autonomes, le chat, le hub d'agents, le lecteur Spotify (ou son repli), la fiche personnage, les chapitres, la recherche, le visualiseur de zoom, le menu GTA et le serveur MCP (outils de lecture, propositions en écriture, jetons à portées) sont utilisables au clavier et au doigt ; les budgets de vitesse sont tenus ou l'écart est expliqué ; les captures de revue existent pour chaque route et chaque largeur ; `MORNING-CHECKLIST.md` et `REVIEW.md` sont à jour.

## Hors périmètre
Pont WhatsApp, Hermes Village, assistant vocal Friday, stems audio adaptatifs, conseil fiscal, juridique ou médical, achat ou virement déclenché par l'app, publication automatique sur un réseau social.
