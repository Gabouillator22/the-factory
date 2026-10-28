import { randomUUID } from "node:crypto";
import { getPrisma } from "../prisma";
import { queueInstagramMessage } from "./instagram";
import { getInstagramUserProfile } from "./instagram";
import { callLlm } from "../llm/call";
import { matchesInstagramTrigger, normalizeInstagramEvent } from "./events";

type FlowNode = { id: string; type?: string; data?: Record<string, any> };
type Flow = { nodes?: FlowNode[]; edges?: Array<{ id?: string; source: string; target: string; sourceHandle?: string | null; label?: string }> };

async function generateReply(message: string, docs: Array<{ title: string; content: string }>) {
  const context = docs.map((doc) => `## ${doc.title}\n${doc.content}`).join("\n\n").slice(0, 12000);
  const result = await callLlm({ agentName: "dm-agent", trigger: "instagram-dm", systemPrompt: `You are a concise customer-support assistant for The Factory. Answer only from the supplied knowledge. Do not invent personal experience, promises, pricing, results, or policies. If the source does not answer, say you will pass it to a human. Keep the reply conversational and short.\n\nKNOWLEDGE:\n${context || "No knowledge documents are available. Do not guess."}`, userMessages: [{ role: "user", content: message }], maxTokens: 240 });
  return result.text.trim();
}

function nextNode(flow: Flow, current: string, handle?: string) {
  const outgoing = (flow.edges || []).filter((item) => item.source === current);
  const edge = handle
    ? outgoing.find((item) => item.sourceHandle === handle || item.label?.toLowerCase() === handle.toLowerCase())
    : outgoing[0];
  return edge ? (flow.nodes || []).find((node) => node.id === edge.target) : undefined;
}

type RunOptions = { startNodeId?: string; vars?: Record<string, unknown>; gateAlreadyPassed?: boolean };
const interpolate = (text: string, contact: any, vars: Record<string, unknown>) => text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key) => {
  if (key === "first_name") return String(contact.name || contact.username || "there").split(/[\s@]/)[0];
  return String(vars[key] ?? "");
});

async function runFlow(automation: any, contact: any, inbound: string, mode: "message" | "private_reply", commentId?: string, commentAt?: Date, options: RunOptions = {}) {
  const flow = (automation.flow || {}) as Flow;
  const nodes = flow.nodes || [];
  if (!nodes.length) return;
  let node: FlowNode | undefined = options.startNodeId ? nodes.find((item) => item.id === options.startNodeId) : nodes.find((item) => ["trigger", "start"].includes(item.type || "")) || nodes[0];
  if (!options.startNodeId && node && ["trigger", "start"].includes(node.type || "")) node = nextNode(flow, node.id);
  const vars = { ...(options.vars || {}) };
  let privateReplySent = false;
  for (let steps = 0; node && steps < 20; steps++) {
    const kind = String(node.type || node.data?.kind || "").toLowerCase();
    const data = node.data || {};
    if (kind.includes("end")) return;
    if (kind.includes("follower")) {
      if (automation.followerGate && contact.isFollower !== true && !options.gateAlreadyPassed) {
        await queueInstagramMessage({ contactId: contact.id, text: "Follow the account, then tap below and I’ll send the resource.", mode, commentId, commentAt, quickReplies: [{ title: "I’ve followed", payload: "FOLLOW_CHECK" }] });
        await getPrisma().conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: nextNode(flow, node.id)?.id || "", vars: { ...vars, gate: true, inbound, commentId: commentId || null, commentAt: commentAt?.toISOString() || null }, status: "waiting_postback" } });
        return;
      }
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("condition")) {
      const needle = String(data.contains || data.keyword || "").toLowerCase();
      const branch = needle && inbound.toLowerCase().includes(needle) ? (data.trueHandle || "yes") : (data.falseHandle || "no");
      node = nextNode(flow, node.id, branch) || nextNode(flow, node.id); continue;
    }
    if (kind.includes("collect") || kind.includes("input")) {
      const question = interpolate(String(data.prompt || "What would you like me to know?"), contact, vars);
      if (question) {
        if (!(mode === "private_reply" && privateReplySent)) {
          await queueInstagramMessage({ contactId: contact.id, text: question, automationId: automation.id, mode, commentId, commentAt });
          if (mode === "private_reply") privateReplySent = true;
        }
      }
      await getPrisma().conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: node.id, vars: { ...vars, variable: String(data.variable || "answer"), inputType: String(data.inputType || "text"), prompt: question }, status: "waiting_input" } });
      return;
    }
    if (kind.includes("delay")) {
      await getPrisma().conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: node.id, vars: vars as any, status: "delayed", resumeAt: new Date(Date.now() + Math.max(1, Number(data.minutes || data.delayMinutes || 60)) * 60_000) } });
      return;
    }
    if (kind.includes("ai")) {
      const docs = await getPrisma().knowledgeDoc.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 12 });
      if (!docs.length) {
        await getPrisma().contact.update({ where: { id: contact.id }, data: { humanTakeover: true } });
        await getPrisma().dmMessage.create({ data: { id: randomUUID(), contactId: contact.id, direction: "outbound", channel: "instagram", text: null, payload: { suggestion: "No active knowledge source is available; hand this conversation to a person." }, automationId: automation.id, aiGenerated: true, status: "draft" } });
        return;
      }
      const answer = await generateReply(inbound, docs);
      if (answer) {
        const setting = await getPrisma().setting.findUnique({ where: { key: "dm_agent" } });
        const config = setting?.value as any;
        if (config?.mode === "draft") await getPrisma().dmMessage.create({ data: { id: randomUUID(), contactId: contact.id, direction: "outbound", channel: "instagram", text: answer, payload: { suggestion: answer }, automationId: automation.id, aiGenerated: true, status: "draft" } });
        else if (config?.mode === "auto") await queueInstagramMessage({ contactId: contact.id, text: answer, automationId: automation.id, mode, commentId, commentAt, aiGenerated: true });
      }
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("public_reply") || kind.includes("comment_reply")) {
      const text = interpolate(String(data.text || data.message || "").trim(), contact, vars);
      if (text && commentId) await queueInstagramMessage({ contactId: contact.id, text, automationId: automation.id, mode: "public_comment_reply", commentId, commentAt });
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("message") || kind.includes("send")) {
      const text = interpolate(String(data.text || data.message || "").trim(), contact, vars);
      if (text) {
        if (mode === "private_reply" && privateReplySent) return;
        await queueInstagramMessage({ contactId: contact.id, text, automationId: automation.id, mode, commentId, commentAt });
        if (mode === "private_reply") privateReplySent = true;
      }
      node = nextNode(flow, node.id); continue;
    }
    if (kind.includes("tag")) {
      const tag = String(data.tag || "").trim();
      if (tag && !contact.tags?.includes(tag)) {
        await getPrisma().contact.update({ where: { id: contact.id }, data: { tags: { push: tag } } });
        contact.tags = [...(contact.tags || []), tag];
      }
    }
    node = nextNode(flow, node.id);
  }
}

export async function processInstagramEvent(event: any) {
  const prisma = getPrisma();
  const change = event.payload as any;
  const normalized = normalizeInstagramEvent(change, event.receivedAt || new Date());
  if (!normalized) return { ignored: true, reason: "Unsupported event or missing sender" };
  const { senderId, text, kind, timestamp: eventDate } = normalized;
  const isComment = kind === "comment";
  const contact = await prisma.contact.upsert({
    where: { channel_externalId: { channel: "instagram", externalId: senderId } },
    create: { id: randomUUID(), channel: "instagram", externalId: senderId, username: normalized.username || null, lastInboundAt: isComment ? null : eventDate },
    update: { username: normalized.username || undefined, ...(!isComment ? { lastInboundAt: eventDate } : {}) },
  });
  const externalMessageId = normalized.externalId || String(event.externalId || "");
  if (text || kind === "postback" || kind === "reaction") {
    try { await prisma.dmMessage.create({ data: { id: randomUUID(), contactId: contact.id, direction: "inbound", channel: "instagram", text: text || `[${kind}]`, payload: change, externalMessageId: externalMessageId || undefined, status: "received" } }); }
  catch (error: any) { if (error?.code === "P2002") return { duplicate: true }; throw error; }
  }
  if (/^(stop|unsubscribe|cancel|end)$/i.test(text.trim())) {
    await prisma.contact.update({ where: { id: contact.id }, data: { optedOut: true } });
    return { recorded: true, optedOut: true };
  }
  if (contact.optedOut) return { recorded: true, paused: true, reason: "Contact opted out" };
  if (contact.humanTakeover) return { recorded: true, paused: true, reason: "Human takeover is active" };

  const state = await prisma.conversationState.findFirst({ where: { contactId: contact.id, status: { in: ["waiting_input", "waiting_postback"] } }, orderBy: { updatedAt: "desc" } });
  if (state) {
    const automation = await prisma.automation.findUnique({ where: { id: state.automationId } });
    if (automation && kind === "postback" && (state.vars as any)?.gate) {
      let profile;
      try { profile = await getInstagramUserProfile(senderId); }
      catch (error) { return { recorded: true, waiting: true, reason: error instanceof Error ? error.message : "Could not check follower status" }; }
      await prisma.contact.update({ where: { id: contact.id }, data: { isFollower: profile.isFollower, followerCheckedAt: new Date(), username: profile.username || undefined, name: profile.name || undefined, avatarUrl: profile.avatarUrl || undefined } });
      if (profile.isFollower !== true) {
        await queueInstagramMessage({ contactId: contact.id, text: "I couldn’t confirm the follow yet. Follow the account, then tap “I’ve followed” again.", quickReplies: [{ title: "I’ve followed", payload: "FOLLOW_CHECK" }] });
        return { recorded: true, waiting: true, reason: "Not following (or follow status unavailable)" };
      }
      const vars = { ...(state.vars as any), gate: false };
      await prisma.conversationState.update({ where: { id: state.id }, data: { status: "completed" } });
      await runFlow(automation, contact, String(vars.inbound || ""), "message", undefined, undefined, { startNodeId: String(state.currentNodeId || "") || undefined, vars, gateAlreadyPassed: true });
      return { recorded: true, resumed: true, gatePassed: true };
    }
    if (automation && state.status === "waiting_input" && text) {
      const saved = state.vars as any; const inputType = String(saved.inputType || "text");
      const valid = inputType === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) : inputType === "phone" ? /^[+\d() .-]{7,25}$/.test(text) : true;
      if (!valid) { await queueInstagramMessage({ contactId: contact.id, text: inputType === "email" ? "That doesn’t look like a valid email. Please try again." : "That doesn’t look like a valid phone number. Please try again." }); return { recorded: true, waiting: true, invalidInput: true }; }
      const variable = String(saved.variable || "answer");
      if (inputType === "email") await prisma.contact.update({ where: { id: contact.id }, data: { email: text } });
      if (inputType === "phone") await prisma.contact.update({ where: { id: contact.id }, data: { phone: text } });
      const flow = automation.flow as Flow; const following = nextNode(flow, String(state.currentNodeId || ""));
      await prisma.conversationState.update({ where: { id: state.id }, data: { status: "completed", vars: { ...saved, [variable]: text } } });
      await runFlow(automation, contact, text, "message", undefined, undefined, { startNodeId: following?.id, vars: { ...saved, [variable]: text } });
      return { recorded: true, resumed: true };
    }
  }
  const automations = await prisma.automation.findMany({ where: { channel: "instagram", status: "active" } });
  const matches = automations.filter((automation) => matchesInstagramTrigger(automation, normalized));
  const attributed = matches.find((automation) => automation.pieceId);
  if (attributed && !contact.sourcePieceId) {
    await prisma.contact.update({ where: { id: contact.id }, data: { sourcePieceId: attributed.pieceId, sourceAutomationId: attributed.id } });
    contact.sourcePieceId = attributed.pieceId;
    contact.sourceAutomationId = attributed.id;
  }
  for (const automation of matches) {
    await prisma.automation.update({ where: { id: automation.id }, data: { triggered: { increment: 1 } } });
    const flow = automation.flow as Flow; const first = flow.nodes?.find((item) => ["trigger", "start"].includes(item.type || "")) || flow.nodes?.[0];
    if (automation.followerGate && contact.isFollower !== true) {
      const start = first && ["trigger", "start"].includes(first.type || "") ? nextNode(flow, first.id) : first;
      try {
        await queueInstagramMessage({ contactId: contact.id, text: "Follow the account, then tap below and I’ll send the resource.", mode: isComment ? "private_reply" : "message", commentId: normalized.commentId, commentAt: isComment ? eventDate : undefined, quickReplies: [{ title: "I’ve followed", payload: "FOLLOW_CHECK" }], automationId: automation.id });
        await prisma.conversationState.create({ data: { id: randomUUID(), contactId: contact.id, automationId: automation.id, currentNodeId: start?.id || "", vars: { gate: true, inbound: text, commentId: normalized.commentId || null, commentAt: isComment ? eventDate.toISOString() : null }, status: "waiting_postback" } });
      } catch (error) { await prisma.webhookEvent.update({ where: { id: event.id }, data: { error: String(error) } }); }
      continue;
    }
    try { await runFlow(automation, contact, text, isComment ? "private_reply" : "message", isComment ? normalized.commentId : undefined, isComment ? eventDate : undefined); }
    catch (error) { await prisma.webhookEvent.update({ where: { id: event.id }, data: { error: String(error) } }); }
  }
  return { recorded: true, kind, matched: matches.length };
}

export async function resumeDelayedConversationStates(limit = 50) {
  const prisma = getPrisma();
  const states = await prisma.conversationState.findMany({ where: { status: "delayed", resumeAt: { lte: new Date() } }, orderBy: { resumeAt: "asc" }, take: limit });
  let resumed = 0;
  for (const state of states) {
    const claim = await prisma.conversationState.updateMany({ where: { id: state.id, status: "delayed" }, data: { status: "running" } });
    if (!claim.count) continue;
    const [automation, contact] = await Promise.all([prisma.automation.findUnique({ where: { id: state.automationId } }), prisma.contact.findUnique({ where: { id: state.contactId } })]);
    if (!automation || !contact || contact.optedOut || contact.humanTakeover) {
      await prisma.conversationState.update({ where: { id: state.id }, data: { status: "cancelled" } });
      continue;
    }
    const next = nextNode(automation.flow as Flow, String(state.currentNodeId || ""));
    try {
      await runFlow(automation, contact, "", "message", undefined, undefined, { startNodeId: next?.id, vars: state.vars as Record<string, unknown> });
      await prisma.conversationState.update({ where: { id: state.id }, data: { status: "completed" } });
      resumed++;
    } catch (error) {
      await prisma.conversationState.update({ where: { id: state.id }, data: { status: "failed", vars: { ...(state.vars as any), error: error instanceof Error ? error.message.slice(0, 500) : "Unable to resume flow" } } });
    }
  }
  return { resumed, due: states.length };
}
