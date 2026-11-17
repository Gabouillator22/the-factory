# LOT28 M1: Tab Bar (TODAY · MAP · CAPTURE · SHOP · ME)

**Dépend:** LOT27 moteur live. LOT26 M0 (FactoryShell optimisé).

## Implémentation

**Navigation:** 5 tabs bas (iOS style), texte + glyph, mobile-first (390 px).

```
[Home] [Map] [Capture] [Shop] [Me]
```

**Persistent shell:**
- `FactoryShell` = single instance, persists across tab changes (zero remount).
- Tabs = Next Router Link avec client-side state management (SWR ou Zustand).
- No horizontal overflow (LOT26 M0).

**Tab content:**

| Tab | Route | Contenu |
|---|---|---|
| TODAY | `/today` | Score, Heat, série, The Call, quête du jour, bande des 5 campagnes |
| MAP | `/map` | GTA-V island map (LOT28 M2) |
| CAPTURE | `/capture` | Feuille capture existante (LOT26, inchangée) |
| SHOP | `/shop` | Bank UI (LOT28 M8) |
| ME | `/me` | Character sheet (level, XP, rank, badges, inventory) |

**CHAT n'est PAS un tab.** Messages = notifications push + inbox (LOT26 M6).

**Icons:** Kenney UI (CC0) ou simples glyphes Unicode.

**Navigation state:** Mémoriser l'onglet ouvert (localStorage, top tab persist après reload).

## Tests

- 390 px: pas d'overflow horizontal.
- Tap any tab: transition < 200ms, contenu change.
- Reload page: restaure onglet précédent.
- FactoryShell n'est créé qu'une fois par session (console.log à la création).
