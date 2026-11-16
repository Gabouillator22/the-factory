import {NextRequest,NextResponse} from 'next/server';
import {getPrisma} from '../../../../../lib/prisma';
export async function GET(_:Request,{params}:{params:{id:string}}){
  const db=getPrisma();
  const rows=await db.$queryRaw<Array<{id:string;text:string;type:string|null;isTemplate:boolean}>>`SELECT h.id,h.text,h.type,h.is_template AS "isTemplate" FROM piece_hooks ph JOIN hooks h ON h.id=ph.hook_id WHERE ph.piece_id=${params.id} ORDER BY ph.position`;
  if(rows.length)return NextResponse.json(rows);
  const piece=await db.piece.findUnique({where:{id:params.id},include:{hook:true}});
  return NextResponse.json(piece?.hook?[piece.hook]:[]);
}
export async function PUT(req:NextRequest,{params}:{params:{id:string}}){
  const body=await req.json();
  if(!Array.isArray(body.hookIds)||body.hookIds.length>3||body.hookIds.some((id:unknown)=>typeof id!=='string')||new Set(body.hookIds).size!==body.hookIds.length)
    return NextResponse.json({error:'Select up to three distinct hooks'},{status:400});
  const ids:string[]=body.hookIds;
  try{
    const db=getPrisma();
    const piece=await db.piece.findUnique({where:{id:params.id}});
    if(!piece)throw new Error('Piece not found');
    const hooks=await db.hook.findMany({where:{id:{in:ids}}});
    if(hooks.length!==ids.length)throw new Error('A selected hook no longer exists');
    await db.$executeRaw`DELETE FROM piece_hooks WHERE piece_id=${params.id}`;
    for(let i=0;i<ids.length;i++)await db.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${ids[i]},${i})`;
    const ordered=ids.map(id=>hooks.find(h=>h.id===id)!);
    await db.piece.update({where:{id:params.id},data:{hookId:ids[0]||null,hookText:ordered[0]?.text||null}});
    const result=ordered;
    return NextResponse.json(result);
  }catch(e){return NextResponse.json({error:String(e)},{status:400})}
}
export async function POST(req:NextRequest,{params}:{params:{id:string}}){
 const {hookId}=await req.json();
 if(typeof hookId!=='string')return NextResponse.json({error:'hookId is required'},{status:400});
 try{
 const db=getPrisma();
 const result=await (async()=>{
   const piece=await db.piece.findUnique({where:{id:params.id}});
   if(!piece)throw new Error('Piece not found');
   const hook=await db.hook.findUnique({where:{id:hookId}});
   if(!hook)throw new Error('Hook not found');
   if(piece.hookId)await db.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${piece.hookId},0) ON CONFLICT DO NOTHING`;
   const rows=await db.$queryRaw<Array<{hook_id:string}>>`SELECT hook_id FROM piece_hooks WHERE piece_id=${params.id} ORDER BY position`;
   if(rows.some(x=>x.hook_id===hookId))return hook;
   // The three generated options are delivery choices, not linked inspiration assets.
   // Exclude those IDs from the separate three-item library/inspiration limit.
   const candidates: any[] = Array.isArray(piece.hookCandidatesJson) ? piece.hookCandidatesJson as any[] : [];
   const generatedIds = new Set(candidates.filter((candidate) => !candidate.isTemplate).map((candidate) => candidate.hookId));
   const inspirationCount = rows.filter((row) => !generatedIds.has(row.hook_id)).length;
   if(inspirationCount>=3)throw new Error('Maximum three linked hook inspirations per piece');
   await db.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${hookId},${rows.length})`;
   // Only seed a delivery slot while fewer than three generated options exist.
   // Once those slots are full, linked assets remain inspiration and do not become a hidden fourth option.
   const generatedCount = candidates.filter((candidate) => !candidate.isTemplate).length;
   if(generatedCount < 3 && !candidates.some((candidate) => candidate.hookId === hookId)) candidates.push({ hookId, template: hook.text, text: hook.text, isTemplate: hook.isTemplate, pattern: hook.type || '' });
   if(!piece.hookId)await db.piece.update({where:{id:params.id},data:{hookId,hookText:hook.text,hookCandidatesJson:candidates}});
   else await db.piece.update({where:{id:params.id},data:{hookCandidatesJson:candidates}});
   return hook;
 })();return NextResponse.json(result);
 }catch(e){return NextResponse.json({error:String(e)},{status:400})}
}
