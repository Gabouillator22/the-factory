// npm run writing:check  -> dry-run the writing pipeline on 3 real pieces and print the script, lint flags and ICP check. Writes nothing to scripts/pieces.
import dotenv from 'dotenv'; dotenv.config({ path: '.env.local', quiet: true } as any);
import { getPrisma } from '../lib/prisma';
import { runWritingPipeline } from '../lib/writing/pipeline';
(async () => {
  const db: any = getPrisma();
  const pool = await db.piece.findMany({ where: { deletedAt: null, status: 'idea', notesText: { not: null } }, orderBy: { createdAt: 'desc' }, take: 60 });
  const n = Number(process.env.N || 3); const pieces = Array.from({ length: Math.min(n, pool.length) }, (_, i) => pool[Math.floor((i * pool.length) / n)]);
  for (const p of pieces) {
    const t0 = Date.now();
    try { const r = await runWritingPipeline({ pieceId: p.id, dryRun: true });
      console.log(`\n========== ${p.title}\n\n${r.body}\n\nFLAGS: ${r.flags.join(', ') || '(clean)'} | ${r.lint.stats.words} words (~${Math.round(r.lint.stats.words / 4)}s) | median sentence ${r.lint.stats.median_sentence} | ${r.calls} calls | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e: any) { console.log(`\n========== ${p.title}\nERR ${e.message}`); }
  }
  process.exit(0);
})();
