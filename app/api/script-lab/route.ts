import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../lib/prisma';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const p=getPrisma(), q=request.nextUrl.searchParams;
  const page=Math.max(1,Math.min(10000,Number(q.get('page'))||1));
  const search=(q.get('q')||'').slice(0,300), type=q.get('type');
  const where={...(search?{text:{contains:search,mode:'insensitive' as const}}:{}),...(type?{type}:{})};
  const [structures,hooks,ctas,resources,total,types]=await Promise.all([
    p.scriptStructureLib.findMany({where:{active:true},orderBy:[{category:'asc'},{name:'asc'}]}),
    p.hook.findMany({where:{AND:[where,{OR:[{source:null},{source:{not:'manual'}}]}]},orderBy:[{usesCount:'desc'},{id:'asc'}],skip:(page-1)*50,take:50}),
    p.cta.findMany({where:{active:true},include:{resource:true},orderBy:{name:'asc'}}),
    p.resource.findMany({where:{active:true},orderBy:{kind:'asc'}}),
    p.hook.count({where:{AND:[where,{OR:[{source:null},{source:{not:'manual'}}]}]}}),p.hook.findMany({where:{OR:[{source:null},{source:{not:'manual'}}]},distinct:['type'],select:{type:true}})
  ]);
  return NextResponse.json({structures,hooks,ctas,resources,total,page,pages:Math.max(1,Math.ceil(total/50)),types:types.map(x=>x.type).filter(Boolean)});
}
