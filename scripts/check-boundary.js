require('dotenv').config({ path: '.env.local' });
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const root = path.resolve(__dirname, '..');
const factoryManifest = JSON.parse(fs.readFileSync(path.join(root, 'db/factory-tables.json'), 'utf8'));
const allowedNerveMentions = new Set([
  path.normalize('db/nerve-tables.json'),
  path.normalize('lib/db-guard.ts'),
  path.normalize('migration/_db.js'),
  path.normalize('migration/audit-boundary.js'),
  path.normalize('migration/generate-role-sql.js'),
  path.normalize('scripts/check-boundary.js'),
  path.normalize('CLAUDE.md'),
  path.normalize('AGENTS.md'),
]);
const scanRoots = ['app', 'components', 'lib', 'migration', 'prisma', 'scripts'];
const ignored = new Set(['node_modules', '.next', '.next-stale', '.next-corrupt-20261020']);

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (ignored.has(entry.name)) return [];
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

function relative(file) { return path.relative(root, file).split(path.sep).join('/'); }

async function main() {
  const errors = [];
  const schema = fs.readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
  if (/model\s+\w*nerve_\w*/i.test(schema) || /@@map\("nerve_/i.test(schema)) {
    errors.push('Prisma schema contains a Nerve model or mapping.');
  }
  for (const file of scanRoots.flatMap((name) => walk(path.join(root, name)))) {
    const rel = relative(file);
    if (allowedNerveMentions.has(rel)) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (/\bnerve_/i.test(text)) errors.push(`Forbidden Nerve reference: ${rel}`);
  }

  const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await client.connect();
  try {
    const tables = await client.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    const actual = new Set(tables.rows.map((row) => row.table_name));
    const manifest = new Set(factoryManifest.tables);
    const unknownFactoryTables = [...actual].filter((name) => !name.startsWith('nerve_') && !manifest.has(name));
    const missingFactoryTables = [...manifest].filter((name) => !actual.has(name));
    if (unknownFactoryTables.length) errors.push(`Unknown public tables: ${unknownFactoryTables.join(', ')}`);
    if (missingFactoryTables.length) errors.push(`Missing Factory tables: ${missingFactoryTables.join(', ')}`);

    const fks = await client.query(`
      SELECT tc.table_name AS from_table, ccu.table_name AS to_table
      FROM information_schema.table_constraints tc
      JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name AND ccu.constraint_schema = tc.constraint_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
    `);
    for (const row of fks.rows) {
      if (!row.from_table.startsWith('nerve_') && row.to_table.startsWith('nerve_')) {
        errors.push(`Cross-boundary foreign key: ${row.from_table} -> ${row.to_table}`);
      }
    }
  } finally {
    await client.end();
  }
  if (errors.length) {
    console.error(errors.map((error) => `BOUNDARY FAIL: ${error}`).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Factory/Nerve boundary OK: 0 forbidden references, 0 cross-boundary foreign keys.');
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
