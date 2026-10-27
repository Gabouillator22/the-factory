require("dotenv").config();
const { Client } = require("pg");

const PROMPT = `Read the Title / Angle of this piece, including its notes ({{notes_text}}), its archetype ({{archetype}}) and its linked hooks ({{hooks_linked}}).
Write 3 call-to-action options for the last line of the video, one per bullet.

Rules:
- Format: Comment "KEYWORD" and I'll send you [specific thing].
- KEYWORD is one word (or a very short phrase) taken from this piece's own vocabulary. Never generic ("info", "link").
- The thing sent is the video itself in a savable form plus one small extra (the exact steps plus the template, the prompts plus how to customize them). Never a different topic, never "more info".
- The CTA is the last line. No recap, no sign-off, no course pitch.
- Each option must differ in the thing it offers (template, checklist, audit, prompt pack...).
After the 3 bullets, add one line starting with "Best fit:" naming the option that matches the piece best and why in one sentence.
Only output the bullets and the "Best fit" line.`;

(async () => {
  const c = new Client({ connectionString: process.env.DIRECT_URL });
  await c.connect();
  const r = await c.query(
    `UPDATE ai_field_definitions SET prompt = $1 WHERE entity = 'piece' AND key = 'cta_generator'`,
    [PROMPT]
  );
  console.log("cta_generator updated:", r.rowCount);
  await c.end();
})();
