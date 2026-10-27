require("dotenv").config();
const { Client } = require("pg");

const DDL = `
CREATE TABLE IF NOT EXISTS competitors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  handle TEXT,
  profile_url TEXT,
  website TEXT,
  notes TEXT,
  airtable_id TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scraped_posts (
  id TEXT PRIMARY KEY,
  competitor_id TEXT REFERENCES competitors(id),
  platform "Platform" NOT NULL,
  title TEXT,
  url TEXT,
  summary TEXT,
  views INTEGER,
  likes INTEGER,
  airtable_id TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS playbooks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT,
  format TEXT,
  version TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  prompt TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS carousels (
  id TEXT PRIMARY KEY,
  title TEXT,
  archetype TEXT,
  caption TEXT,
  airtable_id TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS slides (
  id TEXT PRIMARY KEY,
  carousel_id TEXT NOT NULL REFERENCES carousels(id),
  position INTEGER,
  headline TEXT,
  body TEXT,
  beat TEXT,
  status TEXT,
  layout_notes TEXT
);

CREATE TABLE IF NOT EXISTS weekly_plans (
  id TEXT PRIMARY KEY,
  week_label TEXT,
  start_date TIMESTAMP,
  end_date TIMESTAMP,
  posting_goal INTEGER,
  instagram_goal INTEGER,
  instagram_done INTEGER,
  airtable_id TEXT
);
`;

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  console.log("Connected.");
  await client.query(DDL);
  console.log("Extra tables created (competitors, scraped_posts, playbooks, carousels, slides, weekly_plans).");
  await client.end();
}

main().catch((e) => {
  console.error("ERREUR:", e.message);
  process.exit(1);
});
