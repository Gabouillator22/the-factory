---
source: CONTENT MACHINE/system/content/carousels/agents/*.md
ported: 2026-10-28
---

# Orchestration contract

Each stage is one `callLlm` agent with a named input/output artifact and an explicit stop condition. Intake normalizes the brief. Strategy defines angle and narrative. Copy writes slide copy after strategy approval. Visuals define a global system and per-slide frame plan after copy approval. Prompts convert approved copy and visuals into the JSON prompt schema. Generation is handled by the image provider. QA checks narrative, copy, visual consistency, asset selection, export readiness, and exact text.
