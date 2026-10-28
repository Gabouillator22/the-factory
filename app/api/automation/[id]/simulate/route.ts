import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const automation = await getPrisma().automation.findUnique({ where: { id: params.id } });
  if (!automation) return NextResponse.json({ error: "Automation not found" }, { status: 404 });
  let body: any; try { body = await request.json(); } catch { body = {}; }
  const flow = (body.flow || automation.flow) as any; const text = String(body.text || "Example incoming message");
  if (!Array.isArray(flow.nodes)) return NextResponse.json({ error: "Flow has no valid nodes." }, { status: 400 });
  let node = flow.nodes.find((item: any) => ["trigger", "start"].includes(item.type)) || flow.nodes[0];
  const trace: Array<{ node: string; type: string; result: string }> = []; const visited = new Set<string>();
  for (let step = 0; node && step < 25; step++) {
    if (visited.has(node.id)) { trace.push({ node: node.data?.label || node.id, type: node.type, result: "Cycle detected; stopped safely." }); break; }
    visited.add(node.id); const type = String(node.type || "unknown"); const label = String(node.data?.label || node.id);
    if (type === "message") trace.push({ node: label, type, result: `Would queue reply: ${String(node.data?.text || "(empty)")}` });
    else if (type === "ai_reply") trace.push({ node: label, type, result: "Would request a knowledge-grounded answer (no AI call in simulator)." });
    else if (type === "delay") trace.push({ node: label, type, result: `Would pause for ${node.data?.minutes || 60} minutes.` });
    else if (type === "collect_input") trace.push({ node: label, type, result: "Would wait for the next user input." });
    else if (type === "end") { trace.push({ node: label, type, result: "Conversation ends." }); break; }
    else trace.push({ node: label, type, result: `Step evaluated for “${text.slice(0, 80)}”.` });
    const edge = (flow.edges || []).find((item: any) => item.source === node.id);
    node = edge ? flow.nodes.find((item: any) => item.id === edge.target) : undefined;
  }
  return NextResponse.json({ simulator: true, externalWrites: false, trace });
}
