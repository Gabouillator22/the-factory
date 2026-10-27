require('dotenv').config();
const { Client } = require('pg');
const { randomUUID } = require('crypto');

const entries = [
  ['global', 'operator', 'Gabriel runs La Forge, a practical content operating system for creators and operators.'],
  ['global', 'voice', 'Direct, sharp, useful, human-facing, opinionated, concrete, never generic.'],
  ['global', 'language', 'Business and content output should be in English unless a workflow explicitly asks for French.'],
  ['global', 'audience', 'Creators and operators who want a repeatable content system, not motivational noise.'],
  ['global', 'enemy', 'Vague advice, recycled hooks, empty productivity theatre, and content without proof.'],
  ['global', 'proof', 'Prefer concrete examples, receipts, mechanisms, numbers, and lived experience.'],
  ['global', 'cta', 'End with one clear next action; avoid stacking multiple asks.'],
  ['global', 'editing', 'Remove filler, abstractions, throat-clearing, and duplicated claims.'],
  ['platform:instagram', 'format', 'Lead with a strong first line, fast visual progression, and one memorable takeaway.'],
  ['platform:x', 'format', 'Use compact, quotable sentences with a clear point of view and no unnecessary setup.'],
  ['platform:linkedin', 'format', 'Make the business lesson explicit and anchor it in a specific experience or observation.'],
  ['platform:youtube', 'format', 'Promise a clear transformation and sustain curiosity with concrete chapter turns.'],
];

async function main() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  for (const [scope, key, value] of entries) await client.query(`INSERT INTO agent_memory (id, scope, key, value) VALUES ($1,$2,$3,$4) ON CONFLICT (scope,key) DO UPDATE SET value=EXCLUDED.value`, [randomUUID(), scope, key, value]);
  await client.end();
  console.log(`Seeded ${entries.length} durable memory entries.`);
}
main().catch((error) => { console.error(error); process.exit(1); });
