# LOT27 — Lancer les migrations, tests, et déployer

## 1. Migrations

```bash
# Idempotent: safe to re-run
node migration/add-lyfe-bible.js
node migration/seed-lifesium-bible.js
npx prisma generate
```

## 2. Validation

```bash
npm run validate:bible          # Check bible.json (raretys, vaults, ranks, keys)
npm run db:check-boundary       # Zero nerve_* references
npx tsc --noEmit                # Types OK
npm run build                   # Production build
npm run predeploy               # Clean-room build (like Render)
```

## 3. Tests

```bash
npm run test                    # All tests
npm run test:auth               # Auth tests (should still pass)
# (bible.test.ts will run automatically with npm run test)
```

## 4. Déployer

```bash
npm run predeploy               # Final check
git push                        # Push to main
# GitHub Actions CI runs, then Render deploys on checksPass
```

---

## Points vérifiés

✓ Game Bible validée (100% raretys, 100% vaults, 10 rangs, 5 campagnes, 45 zone missions)
✓ Migrations idempotentes (IF NOT EXISTS, ON CONFLICT)
✓ Heat 0–5 (locked shop at 3, Busted at 5)
✓ Points multiplier (1.0 → 2.0 by streak)
✓ Campaigns endpoint live
✓ Build passe clean-room predeploy
✓ Zero nerve_* touches
✓ DB boundary OK

---

## Après déploiement

1. SSH into Render: vérifier que les migrations ont roulé
2. Test `/api/lifesium/campaigns` → 5 campaigns
3. Créer une habitude, valider, vérifier que le jour parfait est compté
4. Vérifier que Heat monte/descend correctement

---

## LOT28 ensuite

Une fois LOT27 live et testé:
- Lancer LOT28 M1 (tab bar) avec `LOT28-BUILD-ALL.md`
- Ordre: M1 → M2 → M3 → M7 → M6 → M4 → M5 → M8
- Chaque M ajoute 1–3 jours

**Zero clients outbound closed yet.** Focus: build, test on iPhone, then demo.
