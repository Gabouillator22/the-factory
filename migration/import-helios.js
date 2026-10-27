// Import des vraies données Helios Content OS (Airtable, base appB1uPE05eUnxceu) vers Supabase (The Factory).
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const RAW = (f) => path.join(__dirname, "raw", f);
const TR = (f) =>
  path.join(
    "/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results",
    f
  );

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function clean(s) {
  if (s == null) return null;
  return String(s).trim() || null;
}

function mapIdeaStatus(s) {
  return s === "Queued" ? "captured" : "captured";
}
function mapSourceType(s) {
  const v = clean(s);
  if (v === "AI") return "ai";
  if (v === "Scraped") return "scraped";
  return "organic";
}
function mapPieceStatus(s) {
  const map = {
    Draft: "backlog",
    Idea: "backlog",
    "In Production": "in_edit",
    "Ready To Post": "approved",
    Archived: "recycled",
  };
  const v = clean(s);
  return (v && map[v]) || "backlog";
}
function parseNum(v) {
  if (v == null) return null;
  if (typeof v === "number") return Math.round(v);
  const s = String(v).toLowerCase().replace(/,/g, "").trim();
  const m = s.match(/([\d.]+)\s*(k|m)?/);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (isNaN(n)) return null;
  if (m[2] === "k") n *= 1000;
  if (m[2] === "m") n *= 1000000;
  return Math.round(n);
}
function mapFunnel(s) {
  const v = clean(s);
  if (!v) return null;
  const u = v.toUpperCase();
  if (u.startsWith("TOF")) return "TOFU";
  if (u.startsWith("MID") || u.startsWith("MOF")) return "MOFU";
  if (u.startsWith("BOF") || u.startsWith("BOT")) return "BOFU";
  return null;
}
function mapIgFormat(s) {
  const v = clean(s);
  if (v === "Carousel") return "carousel_designed";
  return "short";
}

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  console.log("Connected via", process.env.DIRECT_URL.replace(/:[^:@]*@/, ":***@"));

  const counts = {};

  async function insertBatch(table, columns, rows) {
    if (!rows.length) {
      counts[table] = (counts[table] || 0) + 0;
      return;
    }
    const chunkSize = 200;
    let inserted = 0;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const values = [];
      const placeholders = chunk.map((row, ri) => {
        const base = ri * columns.length;
        row.forEach((v) => values.push(v));
        return "(" + columns.map((_, ci) => `$${base + ci + 1}`).join(",") + ")";
      });
      const sql = `INSERT INTO ${table} (${columns.join(",")}) VALUES ${placeholders.join(",")} ON CONFLICT (id) DO NOTHING`;
      await client.query(sql, values);
      inserted += chunk.length;
    }
    counts[table] = (counts[table] || 0) + inserted;
  }

  // 1. Pillars (angles-style records, cross-linked)
  {
    const data = readJson(RAW("helios_pillars.json"));
    const rows = data.map((d) => [
      "pil_" + d.id,
      d.title || "(untitled)",
      d.angle || null,
      "draft",
      "{}",
      new Date(),
      new Date(),
    ]);
    await insertBatch(
      "pillars",
      ["id", "title", "belief_statement", "status", "proof_sources", "created_at", "updated_at"],
      rows
    );
  }

  // 2. Ideas Inbox (1602 records)
  {
    const data = readJson(TR("mcp-airtable-list_records-1792235795250.txt")).records;
    const rows = data.map((r) => {
      const f = r.fields;
      return [
        "idea_" + r.id,
        clean(f.Title) || "(untitled)",
        clean(f.Source) || clean(f["Core Belief"]) || null,
        mapSourceType(f["AI / Organic / Scraped"]),
        clean(f["Core Belief"]),
        clean(f["Strong Idea"]),
        clean(f["Suggested Destiny"]),
        mapIdeaStatus(f.Status),
        new Date(),
        new Date(),
      ];
    });
    await insertBatch(
      "ideas",
      [
        "id",
        "title",
        "raw_text",
        "source_type",
        "core_belief",
        "strong_idea",
        "suggested_destiny",
        "status",
        "created_at",
        "updated_at",
      ],
      rows
    );
  }

  // 3. Hook database (1060 records)
  {
    const data = readJson(TR("mcp-airtable-list_records-1792235796709.txt")).records;
    const rows = data.map((r) => {
      const f = r.fields;
      const tags = f.Category ? [String(f.Category)] : [];
      return [
        "hook_" + r.id,
        clean(f.Hook) || "(empty)",
        clean(f["type de hook"]),
        tags,
        new Date(),
      ];
    });
    await insertBatch("hooks", ["id", "text", "type", "tags", "created_at"], rows);
  }

  // 4. Competitors (14 records)
  {
    const data = readJson(RAW("helios_competitors.json"));
    const rows = data.map((d) => [
      "comp_" + d.id,
      d.name,
      d.handle || null,
      d.profileUrl || null,
      d.website || null,
      d.notes || null,
      d.id,
      new Date(),
    ]);
    await insertBatch(
      "competitors",
      ["id", "name", "handle", "profile_url", "website", "notes", "airtable_id", "created_at"],
      rows
    );
  }

  // 5. Scraped posts — Instagram Scraping (849) + Youtube Scraping (348)
  {
    const ig = readJson(TR("mcp-airtable-list_records-1792235794138.txt")).records;
    const yt = readJson(TR("mcp-airtable-list_records-1792235791300.txt")).records;
    const rowsIg = ig.map((r) => {
      const f = r.fields;
      return [
        "scr_ig_" + r.id,
        Array.isArray(f.Creator) && f.Creator[0] ? "comp_" + f.Creator[0] : null,
        "instagram",
        clean(f["Main Idea"]) || clean(f["Reel Hook"]) || "(untitled)",
        clean(f["Post URL"]),
        clean(f["Detailed Idea"]) || clean(f.Caption),
        parseNum(f["Video Views"]),
        parseNum(f.Likes),
        r.id,
        new Date(),
      ];
    });
    const rowsYt = yt.map((r) => {
      const f = r.fields;
      return [
        "scr_yt_" + r.id,
        Array.isArray(f.Competitor) && f.Competitor[0] ? "comp_" + f.Competitor[0] : null,
        "youtube",
        clean(f["Scraped Content Title"]) || "(untitled)",
        clean(f["Source URL"]),
        clean(f["Content Snippet"]),
        parseNum(f.Views),
        null,
        r.id,
        new Date(),
      ];
    });
    await insertBatch(
      "scraped_posts",
      ["id", "competitor_id", "platform", "title", "url", "summary", "views", "likes", "airtable_id", "created_at"],
      rowsIg.concat(rowsYt)
    );
  }

  // 6. Pieces — Instagram (143) + X (176)
  {
    const ig = readJson(TR("mcp-airtable-list_records-1792235854671.txt")).records;
    const x = readJson(TR("mcp-airtable-list_records-1792235854858.txt")).records;
    const rowsIg = ig.map((r) => {
      const f = r.fields;
      return [
        "pc_ig_" + r.id,
        ["instagram"],
        mapIgFormat(f.Format),
        clean(f.Idea) || clean(f["Content Idea"]) || "(untitled)",
        clean(f.Hook),
        mapPieceStatus(f.Status),
        mapFunnel(f.Funnel),
        r.id,
        new Date(),
        new Date(),
      ];
    });
    const rowsX = x.map((r) => {
      const f = r.fields;
      return [
        "pc_x_" + r.id,
        ["x"],
        "tweet",
        clean(f["Content Idea"]) || clean(f.Tweet) || "(untitled)",
        clean(f.Hook),
        mapPieceStatus(f.Status),
        null,
        r.id,
        new Date(),
        new Date(),
      ];
    });
    await insertBatch(
      "pieces",
      [
        "id",
        "platform",
        "format",
        "title",
        "hook_text",
        "status",
        "funnel",
        "airtable_rec_id",
        "created_at",
        "updated_at",
      ],
      rowsIg.concat(rowsX)
    );
  }

  // 7. Youtube pillar-table pieces (10) + Scripts (11)
  {
    const yt = readJson(RAW("helios_youtube.json"));
    const scripts = readJson(RAW("helios_scripts.json"));
    const rowsYt = yt.map((d) => [
      "pc_yt_" + d.id,
      ["youtube"],
      "youtube_long",
      d.title,
      d.hook || null,
      "backlog",
      d.id,
      new Date(),
      new Date(),
    ]);
    const rowsScripts = scripts.map((d) => [
      "pc_sc_" + d.id,
      [d.type === "Instagram Carousel" ? "instagram" : "youtube"],
      d.type === "Instagram Carousel" ? "carousel_designed" : "youtube_long",
      d.title,
      null,
      "scripted",
      d.id,
      new Date(),
      new Date(),
    ]);
    await insertBatch(
      "pieces",
      ["id", "platform", "format", "title", "hook_text", "status", "airtable_rec_id", "created_at", "updated_at"],
      rowsYt.concat(rowsScripts)
    );

    const scriptRows = scripts.map((d) => [
      "sc_" + d.id,
      "pc_sc_" + d.id,
      d.body,
      1,
      new Date(),
    ]);
    await insertBatch("scripts", ["id", "piece_id", "body", "version", "created_at"], scriptRows);
  }

  // 8. Playbooks (10)
  {
    const data = readJson(RAW("helios_playbooks.json"));
    const rows = data.map((d) => [
      "pb_" + d.id,
      d.name,
      d.channel || null,
      d.format || null,
      d.version || null,
      d.active !== false,
      d.prompt,
      new Date(),
    ]);
    await insertBatch(
      "playbooks",
      ["id", "name", "channel", "format", "version", "active", "prompt", "created_at"],
      rows
    );
  }

  // 9. Weekly plans (5)
  {
    const data = readJson(RAW("helios_weeks.json"));
    const rows = data.map((d) => [
      "wk_" + d.id,
      d.weekLabel,
      d.startDate ? new Date(d.startDate) : null,
      d.endDate ? new Date(d.endDate) : null,
      d.postingGoal || null,
      d.instagramGoal || null,
      d.instagramDone || null,
      d.id,
    ]);
    await insertBatch(
      "weekly_plans",
      ["id", "week_label", "start_date", "end_date", "posting_goal", "instagram_goal", "instagram_done", "airtable_id"],
      rows
    );
  }

  console.log("Import terminé :", counts);
  await client.end();
}

main().catch((e) => {
  console.error("ERREUR IMPORT:", e);
  process.exit(1);
});
