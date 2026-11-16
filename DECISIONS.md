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
- LOT 17 Lifesium est bloqué avant démarrage conformément à son prérequis : `npx tsc --noEmit` passe, mais `npm run db:check-boundary` et `npm run build` ne peuvent pas valider l’état LOT 16 car la connexion Supabase configurée renvoie `tenant/user not found`. Aucune table, route ou mécanique Lifesium ne doit être ajoutée tant que la base existante n’est pas de nouveau accessible.
- LOT 19 GTA layer est bloqué : les checkpoints LOT17 et LOT18 ne sont pas présents comme commits Git. Le HEAD est encore `658b1db` et les changements Lifesium/Skynet sont dans le working tree. Aucun overlay, HUD, téléphone, son, carte ou bulletin n’est ajouté avant commit et validation explicite des deux lots précédents.
