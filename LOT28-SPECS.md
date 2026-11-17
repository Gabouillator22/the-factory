# LOT28 — Reste LOT26 (M1–M8) — Specs seulement

8 phases après LOT27 moteur. Chaque dépend de LOT27 (campagnes, Heat, shop, atlas). Ordre strict.

---

## M1: Tab bar (TODAY · MAP · CAPTURE · SHOP · ME)

**Dépend:** LOT27 moteur live.

- Remplacer la navigation character-basée. Tabs = 5 boutons bas (mobile-first).
- TODAY: agrégat (score, heat, série, The Call, quête du jour, bande campagnes).
- MAP: GTA-V map (LOT26 M2 détail; ici: juste le tab).
- CAPTURE: existing sheet (pas de change).
- SHOP: tab Bank (LOT26 M8 détail; ici: juste l'onglet vide).
- ME: Character sheet (level, XP, rank, badges, inventory, vaults).
- CHAT n'est PAS un tab; messages = notifications push + inbox (LOT26 M6).
- Icônes : texte + glyph, iOS-like.
- Persistent `FactoryShell` (LOT26 M0 optimisation) = pas de remontage à chaque tab.

---

## M2: GTA-V Island Map

**Dépend:** LOT27 atlas complet, M1 tab.

- MapLibre (ou Google Maps key si fourni). Plein écran, tap pour zoomenter.
- Pins 6 couleurs (`pin_types`): or (EMPIRE/ICON/OLYMPIAN), violet (encounter), bleu (activity), blanc (collectible), rouge (random event), vert (safehouse).
- 3–4 missions vivantes + featured du jour. Tap = "Start" (ajoute à backlog).
- Récompenses rarity affichées (C/R/E/L = 30/75/150/400).
- Reroll button (20 pts, 2 max/jour). Skip gratuit.
- Wildcard weekly = une Epic surprise.
- Pas de coordonnées inventées; lieux sans coords = Gabriel les saisit ou API fournit.
- Hors horaires (après 21:00) ou conditions météo (vagues/UV) : missions grises, non-startables.
- Animated (framer-motion ou CSS); pas de lag à 390 px.

---

## M3: Category Icons Table (GTA style, pas character faces)

**Dépend:** LOT27 atlas, M2 map (comprendre les pins).

- Table `atlas.zones` = 7 zones + challenges par thème.
- Replace character-face cards par icons: garage, shop, coffee, barber, beach, office, etc.
- Chaque card = zone + 2–3 missions du jour dans cette zone.
- Tap = scroll la zone entière (toutes les activités).
- Icons de Kenney (CC0 UI ou assets Phuket).
- Mobile-first grid (2–3 colonnes à 390 px).
- No lag, no overlap.

---

## M4: Opal-style Celebration Overlay

**Dépend:** LOT27 moteur (perfect day, rank-up, boss).

- Full-screen animation à chaque boss/perfect day/rank atteint.
- Fond + floated confetti/particles (framer-motion).
- Vibration (Vibration API; iOS 18+ label trick si nécessaire).
- Son court (LOT26 M5).
- Texte court (giver qui parle, par ex. « Perfect! » de Jocko).
- Disparaît après 2–3 s ou tap.
- Seulement une par événement; pas de stacking.

---

## M5: Kenney CC0 Sounds

**Dépend:** LOT27 (perfect day, rank, mission complete triggers).

- Importer Kenney Interface Sounds (CC0). Sélectionner 5–6 sons:
  - success (perfect day, mission complete)
  - levelup (rank change)
  - pickup (item buy)
  - alert (notification)
  - UI (tab click)
- Stocker dans `public/sounds/`.
- Play via Web Audio API ou `<audio>`.
- Mutedown:Settings (default ON).
- Push sound = système (iOS pas controllable; Android OK avec actions).

---

## M6: Push Status + Message Inbox

**Dépend:** LOT27 cast (Goggins, Hormozi, etc.), heat/perfect/rank triggers.

- Notifications push si PWA installée.
- Voix = "Goggins 06:00", "Hormozi DM", "Alfred clôture", etc., avec contenu court du JSON.
- Inbox tab (ou icon badge sur ME) = liste messages, tap = detail + action si applicable (« Start mission »).
- Pas de notifications après 21:00 sauf 06:00 wake.
- Dédoublonner par créneau (1 par heure).
- Tests: VAPID keys doivent être en Render env (user's job, déjà dit).

---

## M7: Briefs & Story per Mission

**Dépend:** LOT27 campaign missions + side missions, LOT28 M6 (voix), agents existants.

- Chaque mission (campaign/side/quest) a un `brief` (court, 1–2 lignes, giver's voice) et optionnel `story` (passage du Director).
- Brief = ce que la mission est. Story = contexte (pourquoi maintenant, lien à la campagne).
- Format: `callLlm` agent `lifesium-mission-writer` si absent.
- UI: Mission card → tap → brief + « Start » button, puis story apparaît post-completion.
- Tone: cinematic, noir, informatif, jamais threatening.
- Pas de menace (copy.banned).

---

## M8: Shop Tab (Bank UI)

**Dépend:** LOT27 shop complet, M1 tab.

- Tab SHOP = grille 3–4 colonnes. Tiers: Quick (haut), Mid (centre), Big (bas).
- Chaque item: nom, prix, état (abordable / "X points restants" / en cooldown / blocked).
- 1 item épinglé (top) = « Next reward: 180 to spa » progress bar (settings réglable).
- Tap = rituel en 2 screens max: confirm + « bought ».
- Heat 3+ : shop grisé, message « locked ».
- Historique (tab « History »): past buys, usage log.
- Vaults: petit panel "Current balance: 1,234 Fun" (cliquable → detail des vaults + transfer).

---

## Validation

Après chaque M: `npm run predeploy ✓`, types ✓, capture test sur iPhone réel ou simulator.

---

## Priorité

**M1** (tabs) → **M2** (map) → **M3** (icons) → **M7** (briefs) → **M6** (push + inbox) → **M4** (celebration) → **M5** (sounds) → **M8** (shop).

M2 and M3 are the game-feel loop; M7 is narrative; M6 is notifications (needs M7 content); M4 is Polish; M5 is Audio; M8 is Commerce.

**Not blocked:** each M is independent after M1 (tabs foundation).

---

## Fini

App feels like GTA: map, missions, rewards, shop, notifications. Mobile first. No lag. Sounds. Notifications. Celebrations. Briefings. All five campaigns live. Can play all day and buy items. Heat works. Series work.
