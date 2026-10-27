// Moteur de champs IA (style Airtable AI fields) + lien bidirectionnel contenu -> pillar.
require("dotenv").config();
const { Client } = require("pg");

const SEED = [
  // entity, key, label, output_type, model, options, prompt
  ["idea", "core_completion", "Core idea (Who/Pain/Why)", "json", "haiku", null,
   "From this idea, fill the core. Title: {{title}}\nAngle: {{angle}}\nSource: {{source_label}}\nReturn JSON {\"who\":\"\",\"pain\":\"\",\"why\":\"\",\"core_belief\":\"\"}. Who = the exact buyer (US agency owner $50K-250K/mo by default). Pain = one concrete operational pain. Why = why it matters now. Core belief = one contestable sentence with an enemy."],
  ["idea", "idea_score", "Idea score", "number", "haiku", null,
   "Score this content idea 0-100 for Gabriel (GTM engineer selling installed AI operations to agencies). Weigh: ICP fit, originality vs source, proof availability, buying intent. Title: {{title}}\nAngle: {{angle}}\nWho: {{who}}\nPain: {{pain}}\nReturn JSON {\"value\":0,\"reason\":\"one sentence\"}."],
  ["idea", "best_formats", "Best platforms & formats", "tags", "haiku", null,
   "Which platform/format combos fit this idea best? Options: instagram:reel, instagram:carousel, youtube:long, youtube:short, x:tweet, x:thread, linkedin:post. Title: {{title}}\nAngle: {{angle}}\nReturn JSON {\"value\":[\"instagram:reel\"],\"reason\":\"\"} with 1-3 items."],
  ["scraped_post", "steal_worthy", "Steal-worthy angle", "text", "haiku", null,
   "This is a competitor post. Title: {{title}}\nCaption: {{summary}}\nExtract the one reusable angle Gabriel could adapt for agency owners WITHOUT copying. Return JSON {\"value\":\"one sentence\"}."],
  ["scraped_post", "hook_type", "Hook type", "select", "haiku", ["question", "stat", "contradiction", "confession", "accusation", "negative", "educational", "story"],
   "Classify the opening hook of this post. Title: {{title}}\nCaption start: {{summary}}\nReturn JSON {\"value\":\"one option\"}."],
  ["piece", "hook_strength", "Hook strength", "number", "haiku", null,
   "Rate this short-form hook 0-10 (specificity, tension, number/disqualification, zero warmup). Hook: {{hook_text}}\nReturn JSON {\"value\":0,\"reason\":\"\"}."],
  ["piece", "shoot_pack", "Shoot pack", "json", "sonnet", null,
   "Prepare filming for a solo creator shooting on iPhone. Title: {{title}}\nFormat: {{format}}\nScript: {{script}}\nReturn JSON {\"shots\":[\"\"],\"broll\":[\"\"],\"on_screen_text\":[\"\"],\"setting\":\"\",\"duration_s\":0}."],
  ["piece", "caption", "Caption + hashtags", "json", "sonnet", null,
   "Write the Instagram caption for this piece in Gabriel's voice (short lines, no em dashes, no hype words). Title: {{title}}\nScript: {{script}}\nCTA: {{cta_text}}\nReturn JSON {\"caption\":\"\",\"hashtags\":[\"\"],\"first_comment\":\"\"}."],
];

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS promoted_from_piece_id TEXT;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ideas_promoted_from_piece_id_fkey') THEN
        ALTER TABLE ideas ADD CONSTRAINT ideas_promoted_from_piece_id_fkey
          FOREIGN KEY (promoted_from_piece_id) REFERENCES pieces(id) ON DELETE SET NULL;
      END IF;
    END $$;

    CREATE TABLE IF NOT EXISTS ai_field_definitions (
      id TEXT PRIMARY KEY,
      entity TEXT NOT NULL,              -- 'idea' | 'piece' | 'scraped_post' | 'competitor' | 'hook'
      key TEXT NOT NULL,
      label TEXT NOT NULL,
      output_type TEXT NOT NULL,         -- 'text' | 'number' | 'select' | 'tags' | 'json'
      options TEXT[] DEFAULT '{}',       -- choix si output_type = 'select'
      prompt TEXT NOT NULL,              -- template avec {{variables}}
      model TEXT NOT NULL DEFAULT 'haiku',
      active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT now(),
      UNIQUE (entity, key)
    );

    CREATE TABLE IF NOT EXISTS ai_field_values (
      field_id TEXT NOT NULL REFERENCES ai_field_definitions(id) ON DELETE CASCADE,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      value JSONB,
      reason TEXT,
      status TEXT DEFAULT 'done',        -- 'done' | 'failed' | 'running'
      agent_run_id TEXT,
      computed_at TIMESTAMP DEFAULT now(),
      PRIMARY KEY (field_id, entity_id)
    );
    CREATE INDEX IF NOT EXISTS idx_ai_values_entity ON ai_field_values(entity, entity_id);
  `);

  for (const [entity, key, label, type, model, options, prompt] of SEED) {
    await c.query(
      `INSERT INTO ai_field_definitions (id, entity, key, label, output_type, options, prompt, model)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (entity, key) DO NOTHING`,
      [`aif_${entity}_${key}`, entity, key, label, type, options || [], prompt, model]
    );
  }
  const n = await c.query(`SELECT entity, count(*) FROM ai_field_definitions GROUP BY entity ORDER BY entity`);
  console.table(n.rows);
  await c.end();
})().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
