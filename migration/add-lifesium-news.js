const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS life_news_sources (
        id text PRIMARY KEY, key text NOT NULL UNIQUE, kind text NOT NULL, url text NOT NULL,
        weight integer NOT NULL DEFAULT 1, active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS life_news_items (
        id text PRIMARY KEY, source_id text NOT NULL, url text NOT NULL UNIQUE, title text NOT NULL,
        published_at timestamptz, raw_summary text, score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 10),
        headline text, why_it_matters text, tags jsonb NOT NULL DEFAULT '[]'::jsonb,
        state text NOT NULL DEFAULT 'new' CHECK (state IN ('new','read','saved','dismissed','sent_to_factory')),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS life_news_items_state_published_idx ON life_news_items (state, published_at DESC);
    `);
    const sources = [
      ['hn','hn','https://hacker-news.firebaseio.com/v0/topstories.json',2],
      ['openai','rss','https://openai.com/news/rss.xml',3],
      ['deepmind','rss','https://deepmind.google/blog/rss.xml',2],
      ['huggingface','rss','https://huggingface.co/blog/feed.xml',2],
    ];
    for (const [key, kind, url, weight] of sources) await db.query(
      `INSERT INTO life_news_sources (id,key,kind,url,weight) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (key) DO NOTHING`,
      [`news-${key}`, key, kind, url, weight]
    );
    console.log('Lifesium newsroom tables and read-only sources are ready.');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
