import { randomUUID } from "node:crypto";
import { getPrisma } from "../prisma";
import { queueInstagramMessage } from "./instagram";
import { callLlm } from "../llm/call";

type FlowNode = { id: string; type?: string; data?: Record<string, any> };
type Flow = { nodes?: FlowNode[]; edges?: Array<{ id?: string; source: string; target: string; sourceHandle?: string | null; label?: string }> };

async function generateReply(message: string, docs: Array<{ title: string; content: string }>) {
  const context = docs.map((doc) => `## ${doc.title}\n${doc.content}`).join("\n\n").slice(0, 12000);
  const result = await callLlm({ agentName: "dm-agent", trigger: "instagram-dm", systemPrompt: `You are a concise customer-support assistant for The Factory. Answer only from the supplied knowledge. Do not invent personal experience, promises, pricing, results, or policies. If the source does not answer, say you will pass it to a human. Keep the reply conversational and short.\n\nKNOWLEDGE:\n${context || "No knowledge documents are available. Do not guess."}`, userMessages: [{ role: "user", content: message }], maxTokens: 240 });
  return result.text.trim();
}

function nextNode(flow: Flow, current: string, handle?: string) {
  const edge = (flow.edges || []).find((item) => item.source === current && (!handle || item.sourceHandle === handle || item.label?.toLowerCase() === handle.toLowerCase()))
    || (flow.edges || []).find((item) => item.source === current);
  return edge ? (flow.nodes || []).find((node) => node.id === edge.target) : undefined;
}

async function runFlow(automation: any, contact: any, inbound: string, mode: "message" | "private_reply", commentId?: string, commentAt?: Date) {
  const flow = (automation.flow || {}) as Flow;
  const nodes = flow.nodes || [];
  if (!nodes.length) return;
  let node: FlowNode | undefined = nodes.find((item) => ["trigger", "start"].includes(item.type || "")) || nodes[0];
  if (["trigger", "start"].includes(node.type || "")) node = nextNode(flow, node.id) || node;
  for (let steps = 0; node && steps < 20; steps++) {
    const kind = String(node.type || node.data?.kind || "").toLowerCase();
    const data = node.data || {};
    if (kind.includes("end")) return;
    if (kind.includes("follower")) {
      if (automation.followerGate && contact.isFollower === false) return;
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("condition")) {
      const needle = String(data.contains || data.keyword || "").toLowerCase();
      const branch = needle && inbound.toLowerCase().includes(needle) ? (data.trueHandle || "yes") : (data.falseHandle || "no");
      node = nextNode(flow, node.id, branch); continue;
    }
    if (kind.includes("collect") || kind.includes("input")) {
      const state = await getPrisma().conversationState.findFirst({ where: { contactId: contact.id, automationId: automation.id, status: "waiting_input" } });
      if (state) await getPrisma().conversationState.update({ where: { id: state.id }, data: { vars: { ...(state.vars as any), [String(data.variable || "answer")]: inbound }, status: "completed", currentNodeId: node.id } });
      else await getPrisma().conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: node.id, vars: { prompt: data.prompt || "" }, status: "waiting_input" } });
      return;
    }
    if (kind.includes("delay")) {
      await getPrisma().conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: node.id, vars: {}, status: "delayed", resumeAt: new Date(Date.now() + Math.max(1, Number(data.minutes || data.delayMinutes || 60)) * 60_000) } });
      return;
    }
    if (kind.includes("ai")) {
      const docs = await getPrisma().knowledgeDoc.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 12 });
      const answer = await generateReply(inbound, docs);
      if (answer) await queueInstagramMessage({ contactId: contact.id, text: answer, automationId: automation.id, mode, commentId, commentAt, aiGenerated: true });
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("message") || kind.includes("send")) {
      const text = String(data.text || data.message || "").trim();
      if (text) await queueInstagramMessage({ contactId: contact.id, text, automationId: automation.id, mode, commentId, commentAt });
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("tag")) {
      const tag = String(data.tag || "").trim();
      if (tag) await getPrisma().contact.update({ where: { id: contact.id }, data: { tags: { push: tag } } });
    }
    node = nextNode(flow, node.id);
  }
}

function matchingAutomation(automation: any, field: string, text: string) {
  const trigger = String(automation.triggerType).toLowerCase();
  const config = automation.triggerConfig as any;
  if (field.includes("comment")) return trigger.includes("comment") && (!config.keyword || text.toLowerCase().includes(String(config.keyword).toLowerCase()));
  if (field.includes("message")) return (trigger.includes("keyword") || trigger.includes("message") || trigger.includes("dm")) && (!Array.isArray(config.keywords) || !config.keywords.length || config.keywords.some((word: string) => text.toLowerCase().includes(word.toLowerCase())));
  return false;
}

export async function processInstagramEvent(event: any) {
  const prisma = getPrisma();
  const change = event.payload as any;
  const field = String(change.field || "");
  const value = change.value || {};
  const message = value.message || value;
  const senderId = String(value.from?.id || value.sender?.id || message.from?.id || "");
  const text = String(message.text || value.text || "");
  if (!senderId || !text) return { ignored: true };
  const isPrivateReply = field.toLowerCase().includes("comment");
  const timestampValue = Number(value.timestamp || message.timestamp || event.receivedAt?.getTime() || Date.now());
  const eventDate = new Date(timestampValue < 10_000_000_000 ? timestampValue * 1000 : timestampValue);
  const contact = await prisma.contact.upsert({ where: { channel_externalId: { channel: "instagram", externalId: senderId } }, create: { id: randomUUID(), channel: "instagram", externalId: senderId, username: value.from?.username || value.sender?.username || null, lastInboundAt: isPrivateReply ? null : eventDate }, update: { username: value.from?.username || value.sender?.username || undefined, ...(!isPrivateReply ? { lastInboundAt: eventDate } : {}) } });
  const externalMessageId = String(message.mid || value.id || event.externalId);
  try { await prisma.dmMessage.create({ data: { id: randomUUID(), contactId: contact.id, direction: "inbound", channel: "instagram", text, payload: change, externalMessageId, status: "received" } }); }
  catch (error: any) { if (error?.code === "P2002") return { duplicate: true }; throw error; }
  if (contact.optedOut || contact.humanTakeover) return { recorded: true, paused: true };
  const automations = await prisma.automation.findMany({ where: { channel: "instagram", status: "active" } });
  const matches = automations.filter((automation) => matchingAutomation(automation, field, text));
  for (const automation of matches) {
    await prisma.automation.update({ where: { id: automation.id }, data: { triggered: { increment: 1 } } });
    try { await runFlow(automation, contact, text, isPrivateReply ? "private_reply" : "message", isPrivateReply ? String(value.id || "") : undefined, isPrivateReply ? eventDate : undefined); }
    catch (error) { await prisma.webhookEvent.update({ where: { id: event.id }, data: { error: String(error) } }); }
  }
  return { recorded: true, matched: matches.length };
}
