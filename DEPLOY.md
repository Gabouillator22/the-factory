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
1. render.com, New, **Blueprint**, connecte GitHub en n'autorisant que ce dépôt, branche `main`. Render lit `render.yaml` et crée deux services : `the-factory-lyfe` (le site) et `the-factory-scheduler` (les crons).
2. Render te demande **trois valeurs** : `DATABASE_URL` (l'URL du pooler Supabase, port 6543), `ADMIN_PASSWORD_HASH` (le hash de l'étape 1, collé tel quel) et `OPENAI_API_KEY`. `SESSION_SECRET` et `CRON_SECRET` sont générés ; le scheduler lit `CRON_SECRET` sur le site.
3. L'adresse publique est supposée être `https://the-factory-lyfe.onrender.com` (déjà dans `NEXTAUTH_URL` et `FACTORY_URL`). Si Render ajoute un suffixe au nom, corrige ces deux variables avec la vraie adresse et redéploie le scheduler.
4. Plus tard, dans le tableau de bord du site : `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` et `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (figées au build, donc un nouveau déploiement), puis `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Génère les clés avec `npx web-push generate-vapid-keys`. `DIRECT_URL` ne sert qu'aux migrations lancées depuis ton Mac.
5. Clé Google Maps : dans Google Cloud, ajoute l'adresse Render aux référents autorisés de la clé.
6. Coût : deux services de type starter. Vérifie la grille tarifaire de Render avant de valider.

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


## Pour que les déploiements n'échouent plus
1. **Avant chaque push, lance `npm run predeploy`.** Il construit le dernier commit dans un dossier vide, avec seulement les variables de Render et sans ton `.env.local`. S'il affiche "PREDEPLOY OK", le build Render passera. Il ne teste que ce qui est commité.
2. **Ne mets jamais `NODE_ENV` dans les variables de Render.** Elle s'applique aussi au build et empêche d'installer les dépendances de développement. Render la règle seul au démarrage. C'est ce qui a fait échouer le premier déploiement.
3. **Contrôle GitHub.** `.github/workflows/ci.yml` refait le même build sur un serveur vierge à chaque push, et `render.yaml` (`autoDeployTrigger: checksPass`) n'envoie en production que les commits qui passent. Un commit cassé ne remplace donc plus la version qui tourne.
4. **Ne clique pas sur Manual Deploy pendant qu'un déploiement tourne.** Avec la règle par défaut de ton espace de travail, un nouveau déploiement annule celui en cours. Dans Render : Workspace Settings, **Overlapping Deploy Policy**, choisis **Wait** : le déploiement en cours se termine, puis Render passe au dernier commit.
5. Une URL `/api/health` qui répond veut dire que le site tourne ; un statut "Deploy failed" garde l'ancienne version en ligne si elle existait.


## Mot de passe refusé, ou pas de mot de passe
- Ouvre `/api/health` : la ligne `hashFormat` dit si le hash enregistré dans Render est bien formé (60 caractères, il commence par `$2b$12$`). S'il est trop long, c'est qu'un retour à la ligne ou une espace a été collé avec. Depuis le 17/11 le site ignore ces espaces ; sinon recolle le hash.
- Test automatique : `npm run test:auth`.
- **La connexion est désactivée par défaut** (décision du 17/11, app privée pour l'instant). Quiconque connaît l'adresse du site peut lire tes données et utiliser ta clé OpenAI. **Pour la remettre** : dans Render, ajoute `AUTH_ENABLED` avec la valeur `true`, puis « Save, rebuild, and deploy » ; `ADMIN_PASSWORD_HASH` et `SESSION_SECRET` doivent alors être présents. Les crons restent protégés par `CRON_SECRET` dans tous les cas.

## 6. Retour arrière et migrations
- Render, Deploys, **Rollback** sur le déploiement précédent.
- Les migrations ne s'exécutent **jamais** automatiquement : lance-les à la main depuis ton Mac (`node migration/<script>.js`), puis `npx prisma generate`.
