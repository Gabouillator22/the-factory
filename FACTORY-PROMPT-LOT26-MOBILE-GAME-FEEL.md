# LOT 26 — L.Y.F.E sur iPhone : stabilité, vitesse, carte GTA, moments de jeu

## 0. Ce que Gabriel voit aujourd'hui (audit du 17/11, site en ligne, iPhone 390 px)

Constats vérifiés sur `https://the-factory-lyfe.onrender.com` en rendu iPhone, et dans le code :

1. **Le contenu déborde à droite sur toutes les pages** : textes coupés ("Main missions move t…", la météo dans l'en-tête, le HUD), panneaux qui se chevauchent.
2. **79 pages enveloppent chacune leur propre `FactoryShell`.** À chaque changement de page, toute la coque (barre, HUD, pile de notifications, feuille de capture, minuteries, SWR) est démontée puis remontée. C'est la cause du "les pages ne changent pas bien", des clignotements, de la lenteur et des notifications qui réapparaissent.
3. **Notifications en double** : la pile affiche trois cartes, dont deux identiques ("HEALER · 10 MINUTES OF BREATH…") et un ancien texte générique ("CAST CALL / Your next update is ready").
4. **La carte s'ouvre zoomée sur la maison** (`zoom: 13`, centrée sur `home`, puis `easeTo` sur la position du joueur). Sans WebGL elle tombe sur la page d'erreur "This page could not be loaded" au lieu d'un repli.
5. **Images trop lourdes** : les visuels de missions font 660 à 860 Ko chacun, `public/lifesium` pèse 17 Mo. Le portrait du personnage est vide (texte "Your character portrait" qui déborde du cercle), l'image de mission est démesurée sur mobile.
6. **`/today` met plus de 2 s avant le premier octet** et lance une douzaine de requêtes.
7. **Aucune notification ni aucun son ne parvient à Gabriel.**
8. **CHAT est un onglet principal** alors qu'il ne doit pas l'être, et la **boutique n'est pas un onglet**.
9. **Les cartes de mission montrent un visage de personnage** au lieu d'une icône de catégorie.

## Règles de ce LOT
- **iPhone d'abord** (section M de LOT24, toujours valable) : tout est conçu et vérifié à 390 px puis élargi.
- Règles repo inchangées : UI en anglais, migrations via `migration/_db.js`, zéro `nerve_*`, `callLlm` pour tout texte, rien ne casse sans clé, aucun secret lu ni affiché.
- **Avant chaque push : `npm run predeploy`** (build du dernier commit dans un dossier vide, comme Render). Ne jamais mettre `NODE_ENV` dans `render.yaml`.
- Lire `FACTORY-PROMPT-LOT25-GAME-ENGINE.md` : la boutique (P2), les cartes de quêtes (P5-B) et le moteur de récompense viennent de là.
- Aucun asset d'un jeu existant : on reprend la grammaire visuelle de la carte de GTA V (blips ronds colorés, légende, waypoint), jamais ses icônes, sons ou polices.

## Plan de design (à respecter)
- **Fond** noir `#000`, panneaux `#0b0a12`, bordures `rgba(255,255,255,.12)`. **Accents** : dégradé Vice `#ff4fa3 → #ff8a3d → #b36bff` pour les moments forts uniquement ; couleurs de type de mission (table M3). Pas de panneau entièrement coloré.
- **Typo** : Anton droit avec inclinaison contrôlée pour titres, chiffres héros et noms de mission ; Geist pour l'interface (corps 16 px sur mobile, jamais sous 12 px) ; Geist Mono pour les compteurs.
- **Mouvement** : un seul moment fort par événement. Transitions d'onglet 180 ms. Rien n'anime en continu sauf les blips actifs et l'anneau d'XP.
- **Mobile, écran Today** :
```
┌──────────────────────────────┐
│ L.Y.F.E        ◎XP  ✦pts  🔔 │  en-tête 56 px : XP en anneau, points, cloche (messages)
├──────────────────────────────┤
│ Série ◯◯◯◯◯◯◯  Chapitre 4     │
│ ☐ Weigh-in  ☐ Pull-ups  …    │  checklist du moment, un tap
│ ▣ NEXT MISSION  (icône ☕)    │  carte affiche, distance, récompense
│ Top 3                         │
├──────────────────────────────┤
│ TODAY  MAP  (◉CAPTURE)  SHOP  ME │  barre d'onglets, zone sûre
└──────────────────────────────┘
```

## M0. Stabilité et vitesse (premier commit, rien d'autre avant)
1. **Une seule coque persistante.** Créer un groupe de routes `app/(game)/layout.tsx` qui monte `FactoryShell` une fois ; retirer l'enveloppe `<FactoryShell>` des 79 pages (codemod, puis vérification visuelle). Le titre de page passe par un contexte ou les métadonnées. Overlays, HUD, pile de notifications, feuille de capture, moteur de son : montés une fois.
2. **Zéro débordement horizontal.** Trouver chaque élément plus large que l'écran (en-tête, HUD, tableaux, cartes à largeur fixe, `min-width`) et le corriger à la source. `overflow-x: hidden` sur `body` est interdit comme seule correction. Test Playwright WebKit sur toutes les routes à 390 et 430 px : `document.documentElement.scrollWidth <= innerWidth`.
3. **Images** : script `scripts/optimize-images.ts` (sharp) qui produit AVIF et WebP en 480, 960 et 1440 px pour `public/lifesium/**` et `public/cast/**` ; `next/image` avec `sizes` partout. Objectif : moins de 120 Ko par visuel de mission en 960 px, `public/lifesium` sous 4 Mo, jamais une image agrandie au-delà de sa source.
4. **Données** : `GET /api/lifesium/today` agrège les requêtes de Today ; cache SWR persisté (IndexedDB) affiché en moins de 300 ms au démarrage ; préchargement des cinq onglets.
5. **Carte sans WebGL** : repli statique (liste des missions à proximité) au lieu de la page d'erreur.
**Sortie** : changement d'onglet perçu sous 300 ms sur iPhone, aucune page qui remonte la coque, aucun débordement, Lighthouse mobile performance ≥ 80 sur `/today`.

## M1. Navigation du pouce
- **Barre d'onglets** (mobile) : **TODAY · MAP · CAPTURE (centre, grand) · SHOP · ME**. CHAT n'est plus un onglet.
- **ME** regroupe personnage, stats, records, badges, archive, réglages. Business et Content Factory restent accessibles depuis ME (section "Work") et depuis la barre latérale sur ordinateur.
- **En-tête unique** : wordmark à gauche ; à droite anneau d'XP, points, cash, cloche. Supprimer le second HUD flottant.
- **Transitions** : View Transitions API pour les changements d'onglet (fondu 180 ms et léger glissement), sans effet si non supportée ou si `prefers-reduced-motion`.

## M2. La carte comme GTA V, sur Phuket
1. **Ouverture sur toute l'île** : `fitBounds` sur Phuket (environ `[[98.25, 7.74], [98.47, 8.21]]`, à ajuster) avec marges ; plus de centrage automatique sur la maison. Bouton "Locate me" pour aller sur Gabriel, bouton "Island" pour revenir à la vue entière.
2. **Animation** : `flyTo` fluide au tap d'un blip, apparition des blips en fondu et léger zoom au changement de niveau, pulsation des missions actives, regroupement des blips aux faibles zooms avec compteur, réticule central discret, boussole. Style sombre désaturé (style nuit de LOT22 §6), Google si la clé existe, sinon MapLibre.
3. **Contenu** : toutes les missions avec lieu, les **side quests générées par LOT25 P5-B** (une par jour au moins, posées sur de vrais lieux : cafés, plages, salles, barbiers, marchés), les drops aléatoires, les lieux découverts. Chaque mission à lieu a un blip ; chaque blip ouvre sa fiche.
4. **Fiche de mission** (feuille du bas) : icône de catégorie, titre, objectif, récompense, preuve attendue, distance, boutons Accept, Route (lien Google Maps) et Start photo.
5. **Légende** façon GTA : liste des catégories avec icône, couleur et compteur, cases à cocher, "Missions only".

## M3. Icônes au lieu des visages
Les visages restent pour les messages des personnages. **Partout ailleurs (cartes de mission, blips, fiches, title cards), une icône de catégorie dans un disque coloré.** Jeu d'icônes **maison** dans `components/gta/blip-icons.tsx`, tracé sur une grille de 24 px à partir de glyphes Lucide (licence ISC), jamais ceux de Rockstar.

| Catégorie | Glyphe | Couleur du disque |
|---|---|---|
| Coffee | tasse | `#ff8a3d` |
| Gym | haltère | `#35d6e0` |
| Muay Thai | gants / poings | `#ff5e57` |
| Pool / Swim | vagues | `#4fa3ff` |
| Beach | parasol | `#ff4fa3` |
| Barber | ciseaux | `#cfe6ff` |
| Garage / Scooter | clé ou scooter | `#a1a1a6` |
| Shop / Market | sac | `#8fd14f` |
| Restaurant | couverts | `#ff8a3d` |
| Coworking / Office | portable / mallette | `#2f6bff` |
| Home | maison | `#ffffff` |
| Bank / ATM | billet | `#8fd14f` |
| Clinic / Pharmacy | croix | `#62e3cf` |
| Viewpoint | montagne | `#35d6e0` |

Le **type de mission** se lit à l'anneau : principale jaune `#f5c242` (lettre du chapitre), side bleue `#4fa3ff` (`?`), défi violet `#b36bff` (`!`), drop aléatoire rose `#ff4fa3` (pulsant), bounty vert `#8fd14f` (`$`), heist rouge `#ff3b3b`. Même code sur la carte, dans les listes et dans la légende.

## M4. Les moments : célébration plein écran façon Opal
- **`CelebrationOverlay`** pour : objectif atteint, montée de niveau, mission principale réussie, palier de série (7, 14, 30, 60, 90), badge, chapitre terminé, achat en boutique. File d'attente, un seul à la fois.
- **Séquence de 2,5 à 3,5 s** : flash sombre, grand chiffre ou icône qui compte, particules dans la palette Vice (canvas, 60 i/s, coupées hors écran), **secousse d'écran** (translations de quelques pixels, 400 ms), **son**, **vibration**, puis "Tap to continue".
- **Vibration, avec les limites réelles** : iPhone ne prend pas en charge l'API de vibration. Utiliser l'astuce du `<input type="checkbox" switch>` cliqué par un `<label>` (iOS 18+, uniquement sur une action de l'utilisateur, non officielle, donc en amélioration progressive) ; `navigator.vibrate` sur Android. Une célébration déclenchée sans geste (arrivée d'un événement) n'aura pas de vibration sur iPhone : la déclencher au tap "Tap to continue" ou lier la célébration au geste qui l'a provoquée (valider, confirmer une capture).
- `prefers-reduced-motion` : pas de secousse ni de particules, le reste est conservé.

## M5. Son
- **Bibliothèque** : [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) (100 sons) et Kenney UI Audio (50 sons), **CC0**, sans attribution obligatoire. Garder leur `License.txt` dans `public/sounds/`. Convertir en `.m4a` courts, normalisés.
- **Correspondance** : tap et onglet (clic doux), validation d'habitude, mission acceptée, mission réussie, montée de niveau (son signature, plus long), pièce et cash, achat, erreur, message reçu dans l'app. Un son par événement, jamais deux.
- **Moteur** `lib/gta/sound.ts` en Web Audio : décodage au premier geste, latence faible, volume et coupure dans Settings, aucun son quand l'app est en arrière-plan. Vérifier dans la doc Safari si l'interrupteur silencieux coupe le Web Audio et documenter le comportement (`navigator.audioSession` si disponible).
- **Notifications push : le son est celui du système, il ne se personnalise pas sur iPhone.** Ne pas le promettre.

## M6. Notifications et messages des personnages
1. **Pourquoi rien n'arrive** : ajouter `GET /api/lifesium/push/status` (booléens et compteurs seulement : clés VAPID présentes, nombre d'abonnements, dernier passage du cron `lifesium-push`, dernière erreur) et l'afficher dans Settings. Vérifier que le scheduler Render appelle bien `FACTORY_URL` en 200.
2. **Messages des personnages** : plus d'onglet Chat. Un personnage "écrit" via une notification push et un toast de style iMessage dans l'app, avec son visage. La cloche de l'en-tête ouvre une **boîte de messages** en feuille du bas : fils par personnage, non lus en badge. Répondre reste possible dans le fil (LOT24 N6).
3. **Pile de notifications** : un seul toast à la fois, dédoublonné par type et entité, jamais pour un événement de plus de 10 minutes. Marquer comme lues les anciennes notifications génériques ("Your next update is ready") par un script de migration idempotent.
4. Badge sur l'icône de l'app quand l'API de badge est disponible ; sinon le badge de la cloche.

## M7. Histoire et briefs à chaque mission
- **Chaque mission** porte un brief de 2 à 3 lignes dans la voix de son donneur et un **beat d'histoire** relié au chapitre en cours (`narrative-arc.md`, `lifesium-campaign.json`). Écrits par `lifesium-mission-writer` avec le contexte du chapitre ; texte de secours si le LLM échoue.
- **Démarrage** : carte cinéma avec chapitre, icône de catégorie, titre, objectif, récompense, preuve, et la photo de départ. **Fin** : débrief d'une ligne et l'accroche de la suite.
- **Campagnes** : écran d'introduction en entrant dans un chapitre (Hardpoint maintenant), récapitulatif d'histoire chaque dimanche.

## M8. Boutique en onglet principal
Implémenter LOT25 P2 (portefeuille, règles d'achat, boutique) maintenant : solde de points dans l'en-tête, articles, achat avec confirmation et célébration. Les récompenses réelles restent soumises au "safe to spend" de LOT23.

## Vérification (preuves exigées)
1. `npm run predeploy`, `npx tsc --noEmit`, `npm run test:capture`, `npm run test:auth` verts.
2. Suite Playwright **WebKit, profil iPhone** : aucune page ne déborde ; aucune remontée de coque entre onglets (compteur de montage) ; `/map` s'ouvre sur toute l'île et compte autant de blips que de missions avec lieu ; une célébration simulée s'affiche et se ferme ; aucune image affichée plus grande que sa source.
3. Captures 390 px de chaque onglet, avant et après, dans `design-reference/screenshots/lot26/`.
4. `review/iphone-checklist.md` mis à jour : installation, son au premier tap, vibration sur iOS 18, notification de test reçue écran verrouillé, message d'un personnage reçu.
5. Aucun asset de Rockstar ni de GTA dans le dépôt.

## Hors périmètre
App native App Store, sons de notification personnalisés sur iPhone, pont WhatsApp.
