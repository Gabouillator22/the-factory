-- ============================================================================
-- Rôle dédié à THE FACTORY. À RELIRE puis à EXÉCUTER PAR GABRIEL dans le SQL editor Supabase.
-- Codex ne doit PAS exécuter ce fichier.
--
-- Effet : Factory se connecte avec `factory_app`, qui possède ses 44 tables et 23 types,
-- et n'a AUCUN droit sur les tables nerve_*. Toute requête de Factory vers Nerve échoue avec
-- "permission denied", même si le code a un bug.
-- Aucune instruction de ce script ne vise une table nerve_* : il change seulement le propriétaire
-- des objets Factory listés ci-dessous (seule la requête de vérification en bas nomme nerve_tasks,
-- et elle doit ÉCHOUER). Vérifié avant génération : aucune colonne nerve_* n'utilise un type Factory.
-- ============================================================================

-- 1. Remplace le mot de passe (long, aléatoire), puis garde-le pour .env.local
CREATE ROLE factory_app LOGIN PASSWORD 'REMPLACER_PAR_UN_MOT_DE_PASSE_LONG';

-- 2. Permet à l'utilisateur postgres de continuer à administrer les objets Factory (dashboard, SQL editor)
GRANT factory_app TO postgres;

-- 3. Accès au schéma, et droit de créer ses propres tables/vues (pas d'accès aux objets existants des autres)
GRANT USAGE, CREATE ON SCHEMA public TO factory_app;
GRANT USAGE ON SCHEMA extensions TO factory_app;   -- pour pg_trgm (similarity())

-- 4. Propriété des types Factory
ALTER TYPE public."AgentAutonomy" OWNER TO factory_app;
ALTER TYPE public."AgentModel" OWNER TO factory_app;
ALTER TYPE public."AgentRunStatus" OWNER TO factory_app;
ALTER TYPE public."AssetSource" OWNER TO factory_app;
ALTER TYPE public."AssetType" OWNER TO factory_app;
ALTER TYPE public."BatchType" OWNER TO factory_app;
ALTER TYPE public."CreatedBy" OWNER TO factory_app;
ALTER TYPE public."EditJobStatus" OWNER TO factory_app;
ALTER TYPE public."Energy" OWNER TO factory_app;
ALTER TYPE public."Funnel" OWNER TO factory_app;
ALTER TYPE public."GoalPeriod" OWNER TO factory_app;
ALTER TYPE public."IdeaStatus" OWNER TO factory_app;
ALTER TYPE public."LinkType" OWNER TO factory_app;
ALTER TYPE public."NoteType" OWNER TO factory_app;
ALTER TYPE public."PieceFormat" OWNER TO factory_app;
ALTER TYPE public."PieceStatus" OWNER TO factory_app;
ALTER TYPE public."PillarStatus" OWNER TO factory_app;
ALTER TYPE public."Platform" OWNER TO factory_app;
ALTER TYPE public."SourceType" OWNER TO factory_app;
ALTER TYPE public."TaskStatus" OWNER TO factory_app;
ALTER TYPE public."TaskType" OWNER TO factory_app;
ALTER TYPE public."Tier" OWNER TO factory_app;
ALTER TYPE public."TranscriptSourceType" OWNER TO factory_app;

-- 5. Propriété des tables Factory (liste = db/factory-tables.json)
ALTER TABLE public."agent_memory" OWNER TO factory_app;
ALTER TABLE public."agent_model_bindings" OWNER TO factory_app;
ALTER TABLE public."agent_runs" OWNER TO factory_app;
ALTER TABLE public."agents" OWNER TO factory_app;
ALTER TABLE public."ai_field_definitions" OWNER TO factory_app;
ALTER TABLE public."ai_field_values" OWNER TO factory_app;
ALTER TABLE public."ai_models" OWNER TO factory_app;
ALTER TABLE public."ai_providers" OWNER TO factory_app;
ALTER TABLE public."assets" OWNER TO factory_app;
ALTER TABLE public."batches" OWNER TO factory_app;
ALTER TABLE public."carousels" OWNER TO factory_app;
ALTER TABLE public."competitors" OWNER TO factory_app;
ALTER TABLE public."content_links" OWNER TO factory_app;
ALTER TABLE public."ctas" OWNER TO factory_app;
ALTER TABLE public."edit_jobs" OWNER TO factory_app;
ALTER TABLE public."goals" OWNER TO factory_app;
ALTER TABLE public."hooks" OWNER TO factory_app;
ALTER TABLE public."ideas" OWNER TO factory_app;
ALTER TABLE public."notes" OWNER TO factory_app;
ALTER TABLE public."notifications" OWNER TO factory_app;
ALTER TABLE public."piece_hooks" OWNER TO factory_app;
ALTER TABLE public."piece_outcomes" OWNER TO factory_app;
ALTER TABLE public."piece_status_events" OWNER TO factory_app;
ALTER TABLE public."pieces" OWNER TO factory_app;
ALTER TABLE public."pillar_themes" OWNER TO factory_app;
ALTER TABLE public."pillars" OWNER TO factory_app;
ALTER TABLE public."playbooks" OWNER TO factory_app;
ALTER TABLE public."points_ledger" OWNER TO factory_app;
ALTER TABLE public."post_metrics" OWNER TO factory_app;
ALTER TABLE public."posts" OWNER TO factory_app;
ALTER TABLE public."recycle_queue" OWNER TO factory_app;
ALTER TABLE public."resources" OWNER TO factory_app;
ALTER TABLE public."scraped_posts" OWNER TO factory_app;
ALTER TABLE public."script_structures_lib" OWNER TO factory_app;
ALTER TABLE public."scripts" OWNER TO factory_app;
ALTER TABLE public."settings" OWNER TO factory_app;
ALTER TABLE public."shoot_sessions" OWNER TO factory_app;
ALTER TABLE public."slides" OWNER TO factory_app;
ALTER TABLE public."streak_days" OWNER TO factory_app;
ALTER TABLE public."takes" OWNER TO factory_app;
ALTER TABLE public."task_templates" OWNER TO factory_app;
ALTER TABLE public."tasks" OWNER TO factory_app;
ALTER TABLE public."transcripts" OWNER TO factory_app;
ALTER TABLE public."weekly_plans" OWNER TO factory_app;

-- 6. Limite de connexions pour ne pas écraser Nerve sur le pooler partagé
ALTER ROLE factory_app CONNECTION LIMIT 8;

-- ============================================================================
-- VÉRIFICATIONS (à lancer connecté en tant que factory_app, via le pooler : utilisateur factory_app.<project-ref>)
--   SELECT count(*) FROM pieces;        -- doit marcher
--   SELECT count(*) FROM nerve_tasks;   -- doit échouer : permission denied for table nerve_tasks
--                                       -- (si ça réussit, la protection n'est PAS en place : ne passe pas Factory sur ce rôle)
-- Puis remplace DATABASE_URL / DIRECT_URL dans .env et .env.local par les identifiants factory_app.
--
-- ANNULER (si besoin) : remets les propriétaires à postgres puis supprime le rôle :
--   ALTER TABLE ... OWNER TO postgres;  (même liste)  puis  DROP ROLE factory_app;
-- ============================================================================
