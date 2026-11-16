import { NextRequest, NextResponse } from 'next/server'; import { getPrisma } from '../../../lib/prisma';
export async function GET(request:NextRequest){
  const params=request.nextUrl.searchParams;
  const page=Math.max(1,Math.min(10000,Number(params.get('page'))||1));
  const search=(params.get('q')||'').trim().slice(0,300);
  const type=(params.get('type')||'').trim();
  const filters=[
    ...(search?[{text:{contains:search,mode:'insensitive' as const}}]:[]),
    ...(type?[{type}]:[]),
    {OR:[{source:null},{source:{not:'manual'}}]},
  ];
  const rows=await getPrisma().hook.findMany({
    where:{AND:filters},
    orderBy:[{usesCount:'desc'},{id:'asc'}],
    skip:(page-1)*50,
    take:51,
  });
  return NextResponse.json({hooks:rows.slice(0,50),page,hasMore:rows.length>50});
}
export async function POST(r:NextRequest){const b=await r.json();return NextResponse.json(await getPrisma().hook.create({data:{text:String(b.text||''),type:b.type||null,source:b.source||null,sourceRef:b.sourceRef||null,tags:b.tags||[]}}),{status:201});}
