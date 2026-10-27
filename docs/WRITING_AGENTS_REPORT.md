# The Factory — Writing Agents Report

## Purpose

This document explains how writing agents currently work in The Factory, where their prompts and data live, how a content record is assembled before generation, and which gaps Claude should improve next.

The important distinction is:

- A **writing agent** creates or rewrites editorial output: a Reel script, long-form YouTube script, carousel, X post/thread, LinkedIn post, or TikTok short.
- A **support agent** analyses, scores, classifies, suggests, or updates data around content.
- A **reusable asset** is selected by a human and passed into a writer: hook, framework, CTA, or resource.

The current system is local and internal. The UI is English. The code uses the historical name `runClaude`, but the provider can be OpenAI, Anthropic, OpenRouter, or Ollama depending on the selected model and provider configuration.

## The main content flow

```text
Scraped post / original idea
          ↓
       Pillar
          ↓
       Content piece
          ↓
  human selects hook(s), framework, CTA
          ↓
      writing agent
          ↓
       Script version
          ↓
 human edits, validates, sends to production
          ↓
 publication → metrics → outcomes → learnings
```

The canonical content record is `pieces`. A piece may be connected to a pillar through `pillar_id` or `idea_id`, depending on which lineage has been populated. The writer is supposed to write from the rewritten pillar/content context, not copy a competitor caption directly.

## Scraping analysis is a mandatory gate

The rule is now enforced server-side: a scraped post cannot become a pillar until its transcript has been analyzed by AI.

The scraping analysis route is:

```text
POST /api/research/[scrapedPostId]/analyze
```

It uses the `scrape-transcript-analyzer` agent with a fast OpenAI fallback model and stores the structured result in `scraped_posts.ai_analysis`, with the execution timestamp in `scraped_posts.ai_analyzed_at`. The analysis includes:

- rewritten strategic title;
- big idea: the broader reusable concept, separate from the specific source execution;
- summary;
- reusable angle;
- who / audience;
- pain or problem;
- why the idea works;
- extracted hook;
- hook pattern;
- useful content formats;
- key claims;
- CTA;
- recommendation;
- confidence.

The UI displays these fields in the scraping post page and preview drawer. The “Turn into a pillar” action is disabled until the analysis exists. The API `POST /api/scraped/[id]/to-idea` independently checks `aiAnalyzedAt` and all required analysis fields, so a client-side bypass cannot create an unanalyzed pillar.

When the pillar is created, the extracted analysis is copied into the idea context:

- `ideas.angle` receives the analyzed angle;
- `ideas.strong_idea` receives the analyzed big idea;
- `ideas.who` receives the analyzed who/audience;
- `ideas.pain` receives the analyzed pain;
- `ideas.why` receives the analyzed why;
- `ideas.hook_candidates` receives the extracted hook;
- `ideas.notes` records the extracted CTA;
- `ideas.score_breakdown.sourceAnalysis` keeps the full analysis for traceability;
- `ideas.tags` includes `ai-analyzed`.

This is the intended decision point: Gabriel reviews whether the source is worth reusing, edits the suggested pillar title, and only then creates the rewritten pillar. The competitor caption remains the source evidence, not the pillar title.

## Where the data lives

### Database tables

The main Prisma models and their database tables are:

| Purpose | Prisma model | Table | Important fields |
|---|---|---|---|
| Central idea / pillar lineage | `Idea` | `ideas` | `title`, `rawText`, `angle`, `who`, `pain`, `why`, `sourceScrapedId`, `sourceCompetitorId`, `parentIdeaId`, `score` |
| Strategic theme | `Pillar` | `pillars` | `beliefStatement`, `enemy`, `cost`, `pillarThemeId` |
| Content being written | `Piece` | `pieces` | `title`, `platform`, `format`, `angle`, `who`, `pain`, `why`, `hookText`, `ideaId`, `pillarId`, `notesText`, `language`, `durationSec`, `status` |
| Generated writing versions | `Script` | `scripts` | `pieceId`, `structureLibId`, `body`, `beats`, `onScreenText`, `wordCount`, `estDurationS`, `hookType`, `flags`, `version` |
| Reusable opening lines | `Hook` | `hooks` | `text`, `type`, `category`, `isTemplate`, `placeholders`, `sourceScrapedId`, `performanceScore`, `usesCount` |
| Reusable content structures | `ScriptStructureLib` | `script_structures_lib` | `name`, `category`, `beats`, `template`, `bestForFormats`, `usesCount`, `active` |
| Calls to action | `Cta` | `ctas` | `name`, `kind`, `keyword`, `text`, `destination`, `resourceId` |
| Downloadable/value asset | `Resource` | `resources` | `name`, `kind`, `description`, `url`, `keyword`, `usesCount` |
| Competitor/source post | `ScrapedPost` | `scraped_posts` | `title`, `summary`, `reusableAngle`, `aiAnalysis`, `platform`, `views`, `likes`, `comments`, `transcriptId`, `competitorId` |
| Source transcript | `Transcript` | `transcripts` | transcript text and source metadata |
| Generated carousel | `Carousel` | `carousels` | `pieceId`, `title`, `archetype`, `caption` |
| Carousel slides | `Slide` | `slides` | `carouselId`, `position`, `headline`, `body`, `beat`, `layoutNotes` |
| Agent definition | `Agent` | `agents` | `name`, `role`, `defaultModel`, `allowedTools`, `autonomyLevel`, `status` |
| Agent/model binding | `AgentModelBinding` | `agent_model_bindings` | `agentName`, `modelId`, `temperature`, `maxTokens` |
| Provider model catalog | `AiModel` / `AiProvider` | `ai_models` / `ai_providers` | provider, model name, pricing, context window, active state |
| Prompt overrides and system settings | `Setting` | `settings` | `agent_prompt_<agent-name>`, `gabriel_proof`, `gabriel_tested`, `learnings_current` |
| LLM execution log | `AgentRun` | `agent_runs` | `agentId`, `trigger`, `inputRef`, `outputRef`, `model`, `providerId`, `modelName`, tokens, cost, duration, status |

### Code and prompt files

- `app/api/agents/generate-script/route.ts` is the primary writing route.
- `components/script-studio.tsx` is the human-facing writing workspace inside a content page.
- `components/writing-agent-studio.tsx` powers the agent editor pages.
- `app/api/agents/writers/route.ts` exposes writer agents, creates custom writer agents, and saves their prompt/model configuration.
- `app/agents/writers/page.tsx` lists writing agents.
- `app/agents/writers/[name]/page.tsx` opens one agent for editing.
- `lib/llm/call.ts` resolves the provider/model, enforces provider availability and budget, calls the driver, and logs `agent_runs`.
- `lib/llm/drivers/openai.ts` calls OpenAI when the selected model belongs to the OpenAI provider.
- `lib/anthropic.ts` is a compatibility wrapper around `callLlm`; `runClaude` is a legacy name.
- `prompts/instagram-reel-writer.md` contains the current dedicated Reel writer prompt.
- `prompts/reel-script-writer.md` is the older/general Reel fallback prompt.
- Additional format prompt files are expected by the route: `youtube-script-writer.md`, `carousel-writer.md`, `x-thread-writer.md`, and `linkedin-post-writer.md`. If a dedicated file is absent, the route falls back to `reel-script-writer.md` and adds the `missing_format_prompt` flag.

## Writer agents currently available

The writer registry seeds these agents in `app/api/agents/writers/route.ts`:

| Agent name | Intended use | Current default |
|---|---|---|
| `instagram-reel-writer` | Face-camera Instagram Reel | OpenAI GPT-4o |
| `youtube-long-form-writer` | YouTube long-form script | OpenAI GPT-4o |
| `instagram-carousel-writer` | Instagram carousel writing | OpenAI GPT-4o |
| `x-thread-writer` | X thread | OpenAI GPT-4o |
| `x-post-writer` | Single X post | OpenAI GPT-4o |
| `linkedin-post-writer` | LinkedIn post | OpenAI GPT-4o |
| `tiktok-short-writer` | TikTok short-form script | OpenAI GPT-4o |

Custom agents can be added from `/agents/writers`. A custom agent receives:

1. a slugified name;
2. role `writer`;
3. active status;
4. an `AgentModelBinding`;
5. a prompt stored as `settings.agent_prompt_<slug>`.

The content writer selector reads the active writer registry. The default selected writer is derived from the piece platform and format, but the user can override it before generation.

## How a script generation request works

The request is sent from `components/script-studio.tsx` to:

```text
POST /api/agents/generate-script
```

The body currently contains:

```json
{
  "pieceId": "...",
  "hookIds": ["..."],
  "ctaId": "...",
  "structureLibId": "...",
  "agentName": "instagram-reel-writer",
  "modelId": "openai_gpt4o"
}
```

The route then:

1. Loads the `Piece` with its linked hook, CTA/resource, framework, pillar/idea, and latest script.
2. Resolves up to three hooks. The first hook is the primary hook. The others are supplied as alternatives to consider.
3. Resolves the selected framework from `script_structures_lib`.
4. Resolves the selected CTA and its resource.
5. Reads `gabriel_proof` and `gabriel_tested` from `settings`.
6. Selects the active agent by `agentName`.
7. Loads the dedicated format prompt if it exists.
8. Gives precedence to `settings.agent_prompt_<agentName>` as a prompt override. If absent, it uses the format prompt. A generic `agent_prompt_generate-script` override is the fallback after the agent-specific override.
9. Builds a text input containing the content context, reusable assets, proof/tested notes, platform, language, and target length.
10. Calls `runClaude`, which delegates to `callLlm` and therefore uses the selected provider/model.
11. Parses strict JSON.
12. Creates a new row in `scripts` with a new version, body, word count, estimated duration, hook type, and review flags.
13. If the piece is still `idea` or `backlog`, updates it to `scripted` and persists the selected hook, CTA, and framework links.

The expected writer response is:

```json
{
  "script": "...",
  "word_count": 150,
  "est_seconds": 60,
  "hook_type": "...",
  "flags": []
}
```

## Exact context currently passed to the writer

The current `generate-script` route constructs this context:

```text
IDEA:             piece.title
                  piece.idea.rawText or piece.hookText
ANGLE:            piece.angle or idea.angle or idea.coreBelief
WHO:              piece.who or idea.who
PAIN:             piece.pain or idea.pain
WHY:              piece.why or idea.why
CONTENT NOTES:    piece.notesText
PLATFORM:         piece.platform
LANGUAGE:         piece.language
HOOK:             primary hook.text
OTHER HOOKS:      additional selected hook.text values
CTA_TEXT:         cta.text
CTA_KEYWORD:      cta.keyword
CTA_RESOURCE:     resource.name and resource.description
ARCHETYPE:        framework.name, framework.beats, framework.template
PROOF:            settings.gabriel_proof
TESTED:           settings.gabriel_tested
SOURCES:          currently []
LENGTH_SECONDS:   piece.durationSec or 60
```

Important: the writer does **not** currently load the full transcript, the source scraped post, the source competitor, the pillar theme, previous script versions, learnings, or published performance directly inside `generate-script`. These are the main context gaps to improve.

## How frameworks are used

A framework is stored in `script_structures_lib` and selected in the Script Studio picker via `/api/script-lab`.

The picker exposes:

- `name`: human-readable structure name;
- `category`: currently used for picker filtering, for example Storytelling or Educational;
- `beats`: ordered structure guidance;
- `template`: reusable template text;
- `bestForFormats`: intended format metadata;
- `usesCount`: usage counter;
- `active`: whether it appears in the picker.

When linked to a piece:

- `pieces.structure_id` stores the selected framework on the content;
- `scripts.structure_lib_id` stores the framework used for a specific script version.

The writer receives the framework name, beats, and template in the `ARCHETYPE` section. The framework is guidance, not an autonomous agent and not a separate LLM call.

The UI now has an `Open template` action that opens the framework detail before linking it. Claude should preserve this behavior and improve the detail view rather than hiding framework meaning behind a name alone.

## How hooks are used

Hooks are stored in `hooks`. A piece can have up to three linked hooks through the piece-hook relation/pivot. The primary hook is the first selected hook.

Hook fields relevant to writing:

- `text`: exact hook wording;
- `type`: rhetorical type, such as Warning, Storytelling, Question, or Proof;
- `category`: sector/source category retained from import;
- `is_template`: whether the hook has blanks to fill;
- `placeholders`: detected blanks such as `#`, `X`, or `(insert noun)`;
- `sourceScrapedId`: source post when the hook came from scraping;
- `performanceScore`: derived performance score;
- `usesCount`: number of uses.

The picker loads hooks from `/api/script-lab`, supports text search and type filtering, and pages through 50 hooks at a time. The generation route passes the selected hook text to the writer and stores the primary hook on the piece when generation moves it to `scripted`.

Current gap: the generation route does not yet automatically call a dedicated hook-template filler when `isTemplate` is true. The template status is available in the data model, but the final generation path should resolve a filled hook before writing.

## How CTAs and resources are used

The CTA picker loads active CTAs and their resources. Relevant fields are:

- CTA: `name`, `kind`, `keyword`, `text`, `destination`, `trackingTag`, `resourceId`;
- Resource: `name`, `kind`, `description`, `url`, `keyword`, `tags`.

The writer receives CTA text, CTA keyword, and resource name/description. A resource is currently selected separately in the UI for CTA kinds such as `value_asset` or `comment_keyword`.

Current gap: the CTA/resource context is short and unstructured. A future writer input should clearly distinguish the desired action, exact promised asset, delivery mechanism, keyword, and destination so the agent cannot invent a lead magnet or promise.

## The Reel writer prompt

The current dedicated prompt is `prompts/instagram-reel-writer.md`. It defines:

- mission: approximately 60-second face-camera Reels for Gabriel;
- audience: small-team founders and online business operators interested in Claude, automation, and practical AI systems;
- voice: short, blunt, second-person, concrete, anti-hype, spoken rhythm;
- opinion rules: only claim personal experience for tools/workflows Gabriel built or tested; never invent proof;
- structure: hook, bridge, definition, body, proof, failure mode, takeaway, CTA;
- CTA rule: comment a one-word keyword to receive the exact useful asset plus one small increment;
- blacklist: no em dashes, fake authority, hype vocabulary, invented facts, or unverified claims;
- output: script plus word count, hook type, CTA keyword, and open flags;
- self-check: hook strength, concrete examples, technical-term definitions, benefits, failure mode, CTA, word count, and forbidden claims.

The prompt is editable through `/agents/writers/instagram-reel-writer` and its override is stored in `settings.agent_prompt_instagram-reel-writer`. The file is the default prompt; the database setting is the editable runtime override.

## Other agents around writing

These are not all writer agents, but they affect the writing pipeline:

| Agent | Current behavior |
|---|---|
| `hook-engine` | Generates five hook variants from a piece title/category or supplied text using Haiku-style output. |
| `rewrite-hook` / `hook-rewriter` | Rewrites a piece hook from an instruction and saves `pieces.hook_text`. |
| `transcript-to-piece` | Takes a supplied transcript and target platform, creates a piece and first script. It currently creates the piece without a pillar link. |
| `waterfall` | Creates original derived ideas from a scraped post or piece context. |
| `analyze-and-waterfall` | Proposes five distinct adjacent ideas from scraped/piece context without saving them in the current route. |
| `creator-ideas` | Reads up to ten creator posts and creates source-linked ideas. |
| `creator-brief` | Reads creator posts and stores a creator brief in `settings.creator_brief_<competitorId>`. |
| `score-idea` | Scores an idea and writes score/destiny fields. |
| `suggest-resource` | Suggests up to three existing resources for a piece using only supplied resource IDs. |
| `platform-insights` | Reads up to 100 pieces for a platform and stores dated insights in settings. |
| `post-mortem` | Uses published piece metrics to classify performance reasons and create outcomes. |
| `learnings-update` | Reads recent outcomes and stores `settings.learnings_current`. |

## Model and provider resolution

The user can choose an OpenAI model in Script Studio. The selected `modelId` is sent to `generate-script` and takes precedence over the normal agent binding.

Otherwise, `lib/llm/call.ts` resolves in this order:

1. explicit `modelId` from the request;
2. `agent_model_bindings` row for the agent;
3. legacy fallback mapping by agent name;
4. special AI-field fallback where applicable.

The resolved model determines the provider driver. Before the call, the system checks:

- provider is enabled;
- provider API key environment variable exists;
- monthly provider budget is not exceeded;
- model binding temperature and max tokens.

Every call is logged in `agent_runs` with provider, model, token counts, cost, duration, input reference, output reference, and status. This is the source of truth for cost and execution history.

## Current gaps Claude should improve

### 1. Make the context complete and traceable

The writer should receive a structured context object rather than one large interpolated string. It should include:

- piece fields;
- pillar/idea fields;
- root pillar lineage;
- scraped source post fields;
- transcript text when available;
- creator name and platform;
- selected hook metadata, including template status;
- full framework fields;
- CTA/resource promise;
- relevant proof/tested records;
- current learnings;
- previous script version when rewriting;
- explicit source IDs for auditability.

Do not invent absent values. Mark missing proof/context as a flag.

### 2. Separate writing agents by format properly

The registry already has format-specific names, but the prompt-loader fallback means multiple formats can still receive the Reel prompt. Each active writing agent needs a real dedicated prompt file with the same voice/opinion/blacklist/self-check rules and its own structure, output schema, length, and format constraints.

### 3. Make custom agents first-class

Custom agents are stored and selectable, but the system should also persist explicit input/output schemas, default platform/format, human gate, prompt version, and allowed tools. A custom “Design carousel” agent should be able to define whether it writes the carousel concept, slide outline, slide copy, caption, or all of them.

### 4. Make framework use observable

The run log should record the framework ID, framework version/content, and whether the writer followed each beat. The generated script should retain a structured beat map rather than only a body string when the format supports it.

### 5. Handle template hooks before generation

If `hook.isTemplate` is true, call a hook-template filler with piece title, angle, who, and pillar context. Preserve the original hook link, store the filled wording in `pieces.hook_text`, and show the filled hook in the generation input and review UI.

### 6. Keep human gates explicit

Generation may be automatic. Script validation and publication remain human actions. Flags such as missing proof, unsupported claim, missing source, fallback prompt, or template hook should be visible before the content can move to production.

### 7. Make the learning loop real

Once outcomes exist, inject relevant `learnings_current` content into the writer context by platform, format, hook type, and framework. Do not inject all learnings blindly. Store which learning IDs were used in `agent_runs.inputRef`.

## Suggested improvement order

1. Add a typed `WriterContext` builder shared by every writing route.
2. Load pillar, source post, transcript, creator, and learnings in that builder.
3. Add dedicated prompts and schemas for YouTube, carousel, X, LinkedIn, and TikTok.
4. Add hook-template filling before script generation.
5. Add structured output validation per agent and format.
6. Record framework, hook, CTA, source, and learning IDs in each `AgentRun`.
7. Add prompt/version history and test cases per writing agent.
8. Add a sandbox that runs an agent without saving content or script rows.
9. Add regression tests for: no invented proof, CTA fidelity, framework beat coverage, transcript usage, source lineage, and human gates.

## Useful routes and pages

| Route | Purpose |
|---|---|
| `/content/[id]` | Content detail and Script Studio |
| `/agents/writers` | List and create writing agents |
| `/agents/writers/[name]` | Edit one writing agent prompt/model/status |
| `/agents/settings` | General agent status, model defaults, budgets, run history |
| `/settings/ai` | Provider and model configuration |
| `GET /api/agents/writers` | Active writer agents, bindings, prompts, models |
| `POST /api/agents/writers` | Create a custom writer agent |
| `PATCH /api/agents/writers` | Update prompt, model binding, or status |
| `POST /api/agents/generate-script` | Generate and save a script version |
| `GET /api/script-lab` | Hooks, frameworks, CTAs, resources for the picker |
| `POST /api/agents/hook-engine` | Generate hook variants |
| `POST /api/agents/transcript-to-piece` | Convert supplied transcript into piece/script |

## Source files to inspect first

For any future writing-agent change, Claude should read these files before editing:

1. `app/api/agents/generate-script/route.ts`
2. `components/script-studio.tsx`
3. `app/api/agents/writers/route.ts`
4. `lib/llm/call.ts`
5. `lib/anthropic.ts`
6. `prisma/schema.prisma` models `Piece`, `Idea`, `Script`, `Hook`, `ScriptStructureLib`, `Cta`, `Resource`, `Agent`, `AgentRun`, `Setting`
7. the relevant format prompt in `prompts/`
8. `app/api/script-lab/route.ts`

This report describes the current implementation as measured from the code. If the implementation and this report diverge, inspect the route and schema first, then update this document as part of the same change.
