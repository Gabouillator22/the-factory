# GTA V mechanics, distilled for L.Y.F.E (private reference)

Source: a research document Gabriel shared on 2026-11-17. Figures in it (sales, mission counts, community strategy numbers) were not verified and are not used by the app. What is kept is the design grammar.

## Adopt
- **Campaign in acts.** Prologue, then acts with a theme, ending in a big score and a choice. In L.Y.F.E: Operation Blackwater, Operation Leverage, chapters with dates.
- **Weighted completion.** Main missions 55%, side missions 10%, mastery drills 10%, random events 5%, maintenance and properties 20%. Used as the campaign completion index.
- **Heists.** Scouting, approach choice (smart or loud), setups, finale. Used for projects: the company, a Leverage build, every La Forge 14-day client delivery.
- **Three protagonists as three modes.** Own accent color, own gauge, own special ability, recharged by real effort. Architect, Athlete, Vanguard. One shared wallet.
- **Eight stats raised only by practice.** Never by a generic tap. Five tiers with titles.
- **Medals and replay.** Bronze, silver, gold on optional objectives, best result kept across attempts.
- **Checkpoints and skip.** Missions longer than two days get checkpoints. A blocked mission can be skipped without gold and replayed later.
- **Informational feedback.** The system voice states facts ("Precision 64%, up 6 this month"). No loss threats.
- **Free Roam.** After 90 stable days a habit stops pinging for micro-rewards.
- **Living world.** A weekly satirical bulletin built from his real log. Phone as the hub.
- **Three layers of interface.** Field HUD, quick wheels and menus, a full menu for history and stats. In L.Y.F.E the full menu is the sidebar pages, not a pause screen.

## Adapt
- Mode switch transition: three short steps, 600 ms total, `prefers-reduced-motion` skips it.
- Urgency music: five levels of intensity on focus sessions. Needs four same-tempo loops; the Spotify embed cannot be mixed. Optional, later.

## Skip
- Stock market (LCN, BAWSAQ). Over-engineering for a person with zero outbound clients. The Investor and Naval cover money.
- Pricedown and Chalet fonts, and anything copied from Rockstar. L.Y.F.E uses Anton and Geist.
- "Wasted" and "Busted". L.Y.F.E uses STAND DOWN.
- Crew reliability for human and agent allies. Later; a plain assignee field is enough for now.
- Radar. Removed by decision.

## Color tokens taken from the doc (mode accents only)
Architect `#65B4D4` / `#486774`. Athlete `#ABEDAB` / `#557655`. Vanguard `#FFA357` / `#7F512B`. Gold `#D6B563`. Skill gauge `#F0C850`. Menu highlight `#FCB131`. Danger `#E03232`. Panels `#282828`, selected `#1E1E1E`, dividers `#3C3C3C`, default text `#8C8C8C`, dimmed `#4B4B4B`. Colors only; no assets.
