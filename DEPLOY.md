# Déployer L.Y.F.E sur le web (Render + Supabase) et l'installer sur iPhone

Stack : Next.js sur **Render** (un service web + un worker pour les crons), base **Supabase** existante, dépôt GitHub **privé**. Pas de Vercel : les crons fréquents, le scheduler permanent et le flux live ont besoin d'un serveur qui reste allumé.

## 0. Avant de commencer
- `npm run build` doit passer en local. Le dépôt doit rester privé.
- Ne commite jamais `.env` ni `.env.local` (ils sont ignorés). Vérifie `git status` avant chaque push.

## 1. Mot de passe d'accès
L'app est protégée par un mot de passe unique. Choisis une phrase de **16 caractères ou plus** (la limite de tentatives ne suffit pas à elle seule contre un attaquant qui falsifie son adresse). Génère son empreinte :
```
node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 12))" 'ta phrase de passe longue'
```
Colle le résultat dans Render comme `ADMIN_PASSWORD_HASH` (dans le tableau de bord, pas dans un fichier). Le hash contient des `$`. Dans le tableau de bord de Render, colle-le tel quel. **Dans un fichier `.env` ou `.env.local`, échappe chaque `$` en `\$`** : Next.js interprète sinon les `$` comme des variables et abîme le hash, ce qui rend la connexion impossible. C'est la cause d'un refus de connexion en local avec le bon mot de passe.

## 2. Supabase
- Réglages du projet, Database, **Connection pooling** : copie l'URL du pooler (mode transaction, port 6543) pour `DATABASE_URL`. L'hôte direct peut être injoignable depuis Render (IPv6 seulement) : utilise le pooler.
- `DIRECT_URL` sert aux migrations lancées depuis ton Mac. La base est **la même que celle que tu utilises en local** : en production tu travailles sur tes vraies données.
- Les tables `nerve_*` partagent ce projet : l'app Factory ne les lit ni ne les modifie.
- Avant de mettre des données sensibles (finances, photos), verrouille les tables Factory avec `migration/lock-factory-rls.js` (RLS sans politique). Ne désactive pas l'API de données du projet entier si Nerve l'utilise.

## 3. Render
1. render.com, New, **Blueprint**, connecte GitHub en n'autorisant que ce dépôt. Render lit `render.yaml` et crée deux services : `the-factory-lyfe` (web) et `the-factory-scheduler` (worker).
2. Renseigne les variables marquées "à saisir" : `DATABASE_URL`, `DIRECT_URL`, `ADMIN_PASSWORD_HASH`, `OPENAI_API_KEY` (et les clés Cloudinary seulement si tu utilises la Content Factory avec des médias). `SESSION_SECRET` et `CRON_SECRET` sont générés automatiquement et partagés par les deux services.
3. **Avant le premier build** (ces deux valeurs sont figées dans le code au build) : `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` et `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. Facultatifs au départ, la carte et les notifications resteront en repli sinon.
4. Notifications : `npx web-push generate-vapid-keys`, puis `VAPID_PUBLIC_KEY` et `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (la même clé publique), `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:ton@email`).
5. Après le premier déploiement, note l'URL publique du service web (`https://….onrender.com`) et mets-la dans `NEXTAUTH_URL` (web) et `FACTORY_URL` (worker). Le worker doit appeler l'URL **publique en https**. Redéploie le worker.
6. Clé Google Maps : dans Google Cloud, ajoute l'URL Render aux référents autorisés de la clé.
7. Coût : deux services de type starter. Vérifie la grille tarifaire de Render avant de valider.


## 3b. Ce qu'il faut pour que les photos et les agents marchent
- **Photos** : elles sont envoyées à l'app, lues par l'agent de vision (OpenAI) puis stockées dans ta base, derrière la connexion. Aucun compte tiers, aucune URL publique. Lance une fois `node migration/add-lifesium-capture-images.js` sur la base (déjà fait sur l'actuelle). Une photo réduite pèse environ 100 Ko ; surveille la taille de la base.
- **Agents IA** : la base contient les modèles et les liaisons d'agents après `node migration/seed-lifesium-agents.js` (idempotent, OpenAI seulement, plafond 20 $ par mois). Elle a été lancée sur la base actuelle ; relance-la sur toute nouvelle base. Clé requise : `OPENAI_API_KEY`.
- **Validation par photo** : l'agent de vision lit chaque photo côté serveur. Le client ne peut ni fournir de score ni inventer une validation. Test de non-régression : `npm run test:capture`.

## 4. Vérifier
- `https://<ton-url>/api/health` répond `{"ok":true,...}`.
- `https://<ton-url>/` te renvoie vers `/login` ; ta phrase de passe te donne accès.
- Journaux du worker : "jobs registered", puis des lignes avec le statut **200** (un 401 veut dire que `CRON_SECRET` n'est pas partagé).

## 5. Sur l'iPhone
1. Ouvre l'URL dans **Safari** (pas Chrome : seul Safari installe une app web avec notifications sur iPhone).
2. Partager, **Sur l'écran d'accueil**, Ajouter. Ouvre L.Y.F.E **depuis la nouvelle icône**.
3. Connecte-toi. Réglages, **Turn on notifications**, accepte. Accepte aussi la caméra et la position quand l'app les demande.
4. Limites iOS : pas de notifications si l'app n'est pas sur l'écran d'accueil ; pas de géolocalisation en arrière-plan ; l'app doit être ouverte pour suivre une sortie vélo.

## 6. Retour arrière et migrations
- Render, Deploys, **Rollback** sur le déploiement précédent.
- Les migrations ne s'exécutent **jamais** automatiquement : lance-les à la main depuis ton Mac (`node migration/<script>.js`), puis `npx prisma generate`.
