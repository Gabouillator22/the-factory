import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getPrisma } from '../../../../../lib/prisma';
import { runClaude } from '../../../../../lib/anthropic';
import { runChain } from '../../../../../lib/orchestrator';
import { withLearnings } from '../../../../../lib/system-prompts';

const cleanJson = (text: string) => JSON.parse(text.replace(/```json|```/g, '').trim());

export async function POST(request: NextRequest, { params }: { params: { name: string } }) {
  const body = await request.json(); const prisma = getPrisma(); const chainId = randomUUID();
  try {
    if (params.name === 'idea-to-script') {
      const idea = await prisma.idea.findUnique({ where: { id: body.ideaId }, include: { pillar: true } });
      if (!idea) return NextResponse.json({ error: 'Idea not found' }, { status: 404 });
      const result: any = await runChain([
        { name: 'score-idea', run: async (context) => { if (idea.score && idea.score >= 50) return context; const output = await runClaude({ model: 'haiku', agentName: 'score-idea', trigger: 'workflow:idea-to-script', chainId, inputRef: { ideaId: idea.id }, system: 'Return JSON only: {score:number,suggestedDestiny:string}.', prompt: `${idea.title}\n${idea.rawText || ''}` }); const score = cleanJson(output.text); await prisma.idea.update({ where: { id: idea.id }, data: { score: score.score, suggestedDestiny: score.suggestedDestiny } }); if (score.score < 50) throw new Error('Idea score below 50; review the pillar before creating content.'); return { ...context, score: score.score }; } },
        { name: 'generate-hooks', run: async (context) => { const output = await runClaude({ model: 'haiku', agentName: 'generate-hooks', trigger: 'workflow:idea-to-script', chainId, inputRef: { ideaId: idea.id }, system: 'Return JSON only: [{text:string,type:string,score:number}]. Return exactly 5 hooks.', prompt: `${idea.title}\n${idea.rawText || ''}` }); const hooks = cleanJson(output.text); const created = []; for (const hook of hooks) created.push(await prisma.hook.create({ data: { text: hook.text, type: hook.type, tags: [], usesCount: 0 } })); return { ...context, hooks: created }; } },
        { name: 'create-piece', run: async (context) => { const best = [...context.hooks].sort((a: any, b: any) => (b.score || 0) - (a.score || 0))[0]; const piece = await prisma.piece.create({ data: { title: idea.title, hookText: best.text, hookId: best.id, format: 'short', platform: ['instagram'], status: 'idea', funnel: idea.funnel, pillarId: idea.pillarId, ideaId: idea.id, createdBy: 'agent', tags: ['workflow:idea-to-script'] } }); return { ...context, piece }; } },
        { name: 'generate-script', run: async (context) => { const output = await runClaude({ model: 'sonnet', agentName: 'generate-script', trigger: 'workflow:idea-to-script', chainId, inputRef: { pieceId: context.piece.id }, system: await withLearnings('Return JSON only: {body:string,brollNotes:string,onScreenText:string[]}.', { platform: 'instagram', pillarId: idea.pillarId || undefined }), prompt: `Write a concise script. Title: ${idea.title}. Hook: ${context.piece.hookText}` }); const script = cleanJson(output.text); await prisma.script.create({ data: { pieceId: context.piece.id, body: script.body, brollNotes: script.brollNotes || '', onScreenText: script.onScreenText || [], wordCount: String(script.body).split(/\s+/).length } }); await prisma.piece.update({ where: { id: context.piece.id }, data: { status: 'scripted' } }); return context; } },
        { name: 'lint-script', run: async (context) => { const script = await prisma.script.findFirst({ where: { pieceId: context.piece.id }, orderBy: { createdAt: 'desc' } }); const output = await runClaude({ model: 'haiku', agentName: 'lint-script', trigger: 'workflow:idea-to-script', chainId, inputRef: { pieceId: context.piece.id }, system: 'Return JSON only: {pass:boolean,issues:string[],proofMissing:boolean}.', prompt: script?.body || '' }); const report = cleanJson(output.text); await prisma.piece.update({ where: { id: context.piece.id }, data: { lintReport: report } }); return { ...context, lintReport: report }; } },
      ], { chainId, ideaId: idea.id });
      if (result.piece) await prisma.notification.create({ data: { kind: 'workflow_done', payload: { pieceId: result.piece.id, chainId } } });
      return NextResponse.json({ chainId, pieceId: result.piece?.id, lintReport: result.lintReport });
    }
    return NextResponse.json({ error: `Unknown workflow: ${params.name}` }, { status: 404 });
  } catch (error) { return NextResponse.json({ error: String(error), chainId }, { status: 500 }); }
}
