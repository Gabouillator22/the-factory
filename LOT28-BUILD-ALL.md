# LOT28 — 8 Phases Mobile UI (M1–M8) — Build Prompt

**Dépend:** LOT27 moteur live. **Ordre strict:** M1 → M2 → M3 → M7 → M6 → M4 → M5 → M8.

---

## M1: Tab Bar (TODAY · MAP · CAPTURE · SHOP · ME) — 1–2 jours

**Route:** `/` (racine) → router.push(`/today`, `/map`, `/capture`, `/shop`, `/me`).

- Persistent `FactoryShell` (single instance).
- 5 tabs, iOS-like, bas de l'écran. Icônes + texte.
- localStorage: mémoriser onglet ouvert.
- Pas d'overflow horizontal @ 390 px.
- Tab change: transition < 200ms (framer-motion fade-in).

**Contenu par onglet:**
- TODAY: Score (points du jour), Heat (0–5), série parfaite, The Call, quête du jour, bande des 5 campagnes (barres minces).
- MAP: Plein écran, GTA-V style (M2).
- CAPTURE: Feuille existante (inchangée).
- SHOP: Bank UI (M8).
- ME: Character sheet (niveau, XP, rank, badges, inventaire).

**CHAT ne figure pas.** Messages = notifications push + inbox (M6).

---

## M2: GTA-V Island Map — 2–3 jours

**Route:** `/map`.

- MapLibre (ou Google Maps si clé fournie). Plein écran, zoom/pan.
- Pins 6 couleurs: or (EMPIRE/ICON/OLYMPIAN), violet (encounter), bleu (activity), blanc (collectible), rouge (random_event), vert (safehouse).
- Toujours 3–4 missions vivantes + 1 featured @ 12:00.
- Tap pin → "Start" button (ajoute à The Call).
- Rarity affichée (C/R/E/L = 30/75/150/400 pts).
- Reroll: 20 pts, 2 max/jour. Skip: gratuit (new spawn 2h).
- Hors horaires (après 21:00): missions grises, non-startables.
- Pas de coordonnées inventées; lieux sans coords → Gabriel ou API fournit.

---

## M3: Category Icons Table — 1–2 jours

**Route:** `/today` tab, section dédiée (ou carrousel).

- Replace character faces par icons (GTA style): garage, shop, coffee, barber, beach, office, gym, etc.
- 7 zones (`atlas.zones`). Chaque zone = 2–3 missions du jour.
- Grid 2–3 colonnes @ 390 px.
- Tap card → scroll zone entière.
- Icons: Kenney CC0 ou custom SVG.

---

## M7: Mission Briefs & Story — 1 jour

**Chaque mission (campaign/side/quest) a:**
- `brief` (1–2 lignes, giver's voice): "What you do"
- `story` (optionnel, Director): "Why now"

**UI:**
- Mission card → tap → brief + « Start » button.
- Post-completion: story appears.
- Format via `callLlm` agent `lifesium-mission-writer` si absent.
- Tone: cinematic, noir, informatif. Pas de menace (copy.banned).

---

## M6: Notifications Push & Message Inbox — 1–2 jours

**Dépend:** LOT27 cast (Goggins, Hormozi, etc.), LOT28 M7 (briefs).

- Push notifications si PWA installée (Render: user ajoute VAPID keys).
- Voix = déclencheur: Goggins 06:00, Hormozi DM blocks, Alfred clôture, etc.
- Contenu court du JSON (cast roles + voice triggers).
- Inbox tab (ou icon badge sur ME) → list messages, tap = detail + action (« Start mission »).
- Pas de notifications après 21:00 sauf 06:00 wake.
- Dédoublonner: 1 par heure.

---

## M4: Celebration Overlay (Opal-style) — 1 jour

**À chaque boss/perfect_day/rank atteint:**
- Full-screen animation.
- Fond + floated confetti (framer-motion).
- Vibration API (iOS 18+ label trick si nécessaire).
- Son court (LOT28 M5).
- Texte court (giver qui parle).
- Disparaît 2–3 s ou tap.
- 1 par événement max.

---

## M5: Kenney CC0 Sounds — 0.5 jour

**Import Kenney Interface Sounds. Sélectionner 5–6:**
- success (perfect day, mission complete)
- levelup (rank change)
- pickup (item buy)
- alert (notification)
- UI (tab click)

**Stockage:** `public/sounds/`.
**Play:** Web Audio API ou `<audio>`.
**Settings:** toggle (default ON).
**Push sound:** système (iOS: non-controllable, Android: OK).

---

## M8: Shop Tab (Bank UI) — 1–2 jours

**Route:** `/shop`.

- Grille 3–4 colonnes. Tiers: Quick (haut), Mid (centre), Big (bas).
- Item card: nom, prix, état (abordable / "X points left" / cooldown / blocked).
- 1 item épinglé (top) = « Next reward: 180 to spa » progress bar (settings réglable).
- Tap → ritual 2 screens: confirm + « bought ».
- Heat 3+ : shop grisé, « locked ».
- History tab: past buys, usage log.
- Vaults panel: balance Fun, etc.

---

## Validation

**Chaque phase:**
- `npm run predeploy ✓`
- Types ✓
- Capture réelle iPhone ou sim.

**Fini:**
- App feels GTA: map, missions, rewards, shop, notifications.
- Mobile-first, zero lag, sounds, notifications, celebrations, briefs.
- 5 campagnes live. Can play all day, buy items. Heat works. Series works.

---

## Priorité

M1 (tabs foundation) → M2 (map loop) → M3 (icons) → M7 (narrative) → M6 (notifications) → M4 (celebration) → M5 (sounds) → M8 (shop).

Chaque M est indépendant après M1.
