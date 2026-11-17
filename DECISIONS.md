# The Factory V11 — décisions

- Le nom reste **The Factory** et la DA reste celle de Skynet : dark glass, DM Sans/DM Mono, bleu réservé aux actions.
- La DB Supabase cloud reste la source de vérité. La migration V11 est idempotente et se lance avec `node migration/add-script-lib-and-providers.js`; aucun `prisma db push` n’est utilisé.
- `callLlm()` est le seul point d’entrée LLM. Les routes historiques continuent d’utiliser `runClaude()` comme façade de compatibilité, mais celui-ci délègue désormais au binding provider/modèle stocké en DB.
- OpenAI utilise l’API Responses côté serveur avec la clé gardée dans l’environnement, conformément à l’OpenAI Docs officielle. Anthropic, OpenRouter et Ollama utilisent des drivers séparés.
- Le provider OpenAI est seedé actif car la clé est déjà présente dans l’environnement local. Anthropic, OpenRouter et Ollama restent désactivés jusqu’à configuration/validation.
- Le `resource-suggester` utilise le modèle fast lié à la logique Haiku ; la rédaction de script reste Sonnet.
- La génération de script reçoit désormais la structure, le hook, le CTA, le value asset, le pillar/belief et le format avant d’appeler le modèle.
- Les appels IA live ne sont pas lancés automatiquement pendant les tests de build afin d’éviter une dépense involontaire ; le flow est prêt via `/api/agents/generate-script` et `/api/agents/suggest-resource`.
- Les routes applicatives sont protégées par NextAuth ; les routes cron restent protégées par leur Bearer secret et les callbacks d’intégration restent publics uniquement pour leur handshake externe.
- Une pièce est contrainte à une seule plateforme au moment de ses mutations et son format doit être compatible avec cette plateforme. Les transitions passent par `lib/piece-workflow.ts` et sont enregistrées dans `piece_status_events`.
- Les scripts manuels sont sauvegardés via `/api/pieces/[id]/script` pour la première version, puis `/api/scripts/[id]` pour les autosaves. La génération et l’édition restent versionnées séparément.
- Les fournisseurs IA désactivés ne sont plus remplacés silencieusement par un autre fournisseur : l’interface renvoie une erreur explicite demandant d’activer le fournisseur configuré.
- Le relevé LOT17/LOT19 ci-dessus décrit un état ancien du dépôt et ne s'applique plus au HEAD actuel : L.Y.F.E et sa couche GTA sont maintenant présentes et validées par les scripts de build et d'auto-test.

## Décisions L.Y.F.E — 2026-11-17

- Alfred apparaît comme un personnage original de majordome, avec portrait dédié généré pour l'app. Son identité visuelle évoque un majordome élégant sans reprendre l'apparence d'un acteur ou d'un personnage protégé.
- Alfred écrit deux messages privés au board par jour, à des horaires diurnes variables et reproductibles : un créneau le matin et un l'après-midi. Le texte est généré via `callLlm()` avec son prompt, et un message de secours s'affiche si le modèle ne répond pas. Les messages arrivent dans Cast & messages via le pulse existant ; aucun SMS/iMessage externe n'est envoyé.
- La navigation L.Y.F.E ne présente que les sections Life et Business OS. Les routes et données Studio/Content restent dans le dépôt et en base, sans suppression ni migration.
- Le wordmark est monochrome blanc sur noir, avec points blancs entre les lettres et une icône assortie. Les visuels Vice City restent dans les écrans de jeu, pas dans le logo.
- Aucun changement ou ensemencement de données n'a été exécuté sur Supabase dans ce passage. Les contrôles de base sont en lecture seule.
