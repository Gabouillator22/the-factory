import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { callLlm } from "../../../../../lib/llm/call";
import { validateFlow } from "../../../../../lib/dm/flow-schema";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const prompt = String(body.prompt || "").trim();
  if (!prompt || prompt.length > 8000) return NextResponse.json({ error: "Describe the flow in 1–8,000 characters." }, { status: 400 });
  const automation = await getPrisma().automation.findUnique({ where: { id: params.id } });
  if (!automation) return NextResponse.json({ error: "Automation not found." }, { status: 404 });
  try {
    const result = await callLlm({ agentName: "dm-agent", trigger: "dm-flow-builder", systemPrompt: "Convert the user's request into a safe draft Instagram automation flow. Return only JSON shaped as {nodes:[{id,type,position:{x,y},data}],edges:[{id,source,target,sourceHandle?,label?}]}. Allowed types: trigger,start,message,ai_reply,condition,collect_input,delay,tag,follower_gate,public_reply,end. Never invent a URL, price, fact, result, or personal story. Keep a human approval step implicit: this is always saved as a draft and never sends messages. Use a single clear path unless the user explicitly requests branching. For resource delivery use a placeholder that must be reviewed.", userMessages: [{ role: "user", content: prompt }], maxTokens: 2400 });
    let parsed: unknown;
    try { parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()); }
    catch { return NextResponse.json({ error: "The model did not return valid flow JSON. Your saved flow is unchanged." }, { status: 502 }); }
    const validated = validateFlow(parsed);
    if (!validated.ok) return NextResponse.json({ error: `Generated flow failed validation: ${validated.error}. Your saved flow is unchanged.` }, { status: 422 });
    const saved = await getPrisma().automation.update({ where: { id: automation.id }, data: { flow: validated.flow as any, status: "draft" } });
    return NextResponse.json({ automation: saved, flow: validated.flow, draftOnly: true, runId: result.runId });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Flow generation failed. Your saved flow is unchanged." }, { status: 503 });
  }
}
