require("dotenv").config();
const { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  await c.query(`
    ALTER TABLE pieces ADD COLUMN IF NOT EXISTS idea_id TEXT;
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pieces_idea_id_fkey'
      ) THEN
        ALTER TABLE pieces ADD CONSTRAINT pieces_idea_id_fkey
          FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE SET NULL;
      END IF;
    END $$;
    CREATE INDEX IF NOT EXISTS idx_pieces_idea_id ON pieces(idea_id);
  `);
  // Idem pour ideas.source_scraped_id vers scraped_posts
  await c.query(`
    ALTER TABLE ideas ADD COLUMN IF NOT EXISTS source_scraped_id TEXT;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ideas_source_scraped_id_fkey') THEN
        ALTER TABLE ideas ADD CONSTRAINT ideas_source_scraped_id_fkey
          FOREIGN KEY (source_scraped_id) REFERENCES scraped_posts(id) ON DELETE SET NULL;
      END IF;
    END $$;
    CREATE INDEX IF NOT EXISTS idx_ideas_source_scraped_id ON ideas(source_scraped_id);
  `);
  const r = await c.query(`
    SELECT conname FROM pg_constraint
    WHERE conname IN ('pieces_idea_id_fkey','ideas_source_scraped_id_fkey')
  `);
  console.log("FK en place:", r.rows.map((x) => x.conname));
  await c.end();
})();
