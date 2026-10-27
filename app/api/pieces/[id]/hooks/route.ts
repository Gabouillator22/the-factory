import {NextRequest,NextResponse} from 'next/server';
import {getPrisma} from '../../../../../lib/prisma';
export async function GET(_:Request,{params}:{params:{id:string}}){
  const db=getPrisma();
  const rows=await db.$queryRaw<Array<{id:string;text:string;type:string|null}>>`SELECT h.id,h.text,h.type FROM piece_hooks ph JOIN hooks h ON h.id=ph.hook_id WHERE ph.piece_id=${params.id} ORDER BY ph.position`;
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
    const result=await getPrisma().$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM pieces WHERE id=${params.id} FOR UPDATE`;
      const hooks=await tx.hook.findMany({where:{id:{in:ids}}});
      if(hooks.length!==ids.length)throw new Error('A selected hook no longer exists');
      await tx.$executeRaw`DELETE FROM piece_hooks WHERE piece_id=${params.id}`;
      for(let i=0;i<ids.length;i++)await tx.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${ids[i]},${i})`;
      const ordered=ids.map(id=>hooks.find(h=>h.id===id)!);
      await tx.piece.update({where:{id:params.id},data:{hookId:ids[0]||null,hookText:ordered[0]?.text||null}});
      return ordered;
    });
    return NextResponse.json(result);
  }catch(e){return NextResponse.json({error:String(e)},{status:400})}
}
export async function POST(req:NextRequest,{params}:{params:{id:string}}){
 const {hookId}=await req.json();
 if(typeof hookId!=='string')return NextResponse.json({error:'hookId is required'},{status:400});
 try{
 const result=await getPrisma().$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM pieces WHERE id=${params.id} FOR UPDATE`;
   const piece=await tx.piece.findUnique({where:{id:params.id}});
   if(!piece)throw new Error('Piece not found');
   const hook=await tx.hook.findUnique({where:{id:hookId}});
   if(!hook)throw new Error('Hook not found');
   if(piece.hookId)await tx.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${piece.hookId},0) ON CONFLICT DO NOTHING`;
   const rows=await tx.$queryRaw<Array<{hook_id:string}>>`SELECT hook_id FROM piece_hooks WHERE piece_id=${params.id}`;
   if(rows.some(x=>x.hook_id===hookId))return hook;
   if(rows.length>=3)throw new Error('Maximum three hooks per piece');
   await tx.$executeRaw`INSERT INTO piece_hooks(piece_id,hook_id,position) VALUES(${params.id},${hookId},${rows.length})`;
   if(!piece.hookId)await tx.piece.update({where:{id:params.id},data:{hookId,hookText:hook.text}});
   return hook;
 });return NextResponse.json(result);
 }catch(e){return NextResponse.json({error:String(e)},{status:400})}
}
