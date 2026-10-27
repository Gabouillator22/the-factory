import { notFound } from 'next/navigation';
import { FactoryShell } from '../../../components/factory-shell';
import { Breadcrumbs } from '../../../components/breadcrumbs';
import WaterfallGraph from '../../../components/waterfall-graph';
import { getPrisma } from '../../../lib/prisma';
import { displayTitle } from '../../../lib/display';

export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: { runId: string } }) {
  const db = getPrisma();
  const run = await db.agentRun.findUnique({ where: { id: params.runId } });
  if (!run) notFound();
  const input = (run.inputRef || {}) as any;
  const [ideas, pieces] = await Promise.all([db.idea.findMany({ where: { waterfallRunId: params.runId }, orderBy: { createdAt: 'asc' } }), db.piece.findMany({ where: { waterfallRunId: params.runId }, orderBy: { createdAt: 'asc' } })]);
  const generated = [...ideas.map(item => ({ id:item.id, title:displayTitle(item), angle:item.coreBelief||item.rawText||'', platform:item.platform||'unassigned', type:'idea' })), ...pieces.map(item => ({ id:item.id, title:displayTitle(item), angle:item.hookText||'', platform:item.platform[0]||'unassigned', type:'piece' }))];
  const groups = new Map<string, any[]>(); generated.forEach(item => groups.set(item.platform, [...(groups.get(item.platform)||[]), item]));
  let root:any={type:input.sourceType||'idea',id:input.sourceId,title:'Waterfall source',angle:''};
  if(input.sourceType==='idea'){const item=await db.idea.findUnique({where:{id:input.sourceId}});if(item)root={type:'idea',id:item.id,title:displayTitle(item),angle:item.coreBelief||item.rawText||''};}
  if(input.sourceType==='piece'){const item=await db.piece.findUnique({where:{id:input.sourceId}});if(item)root={type:'piece',id:item.id,title:displayTitle(item),angle:item.hookText||''};}
  if(input.sourceType==='pillar'){const item=await db.pillar.findUnique({where:{id:input.sourceId}});if(item)root={type:'pillar',id:item.id,title:item.title,angle:item.beliefStatement||''};}
  const data={root,branches:[...groups.entries()].map(([platform,items])=>({platform,items}))};
  return <FactoryShell><Breadcrumbs items={[{ label: 'Cockpit', href: '/' }, { label: 'Pillars', href: '/piliers' }, { label: 'Waterfall result' }]} /><div className="page-head"><div><p className="eyebrow">IDEATION · WATERFALL</p><h1>Waterfall result</h1><p className="muted">Ideas generated from {data.root.title}.</p></div></div><WaterfallGraph data={data}/></FactoryShell>;
}
