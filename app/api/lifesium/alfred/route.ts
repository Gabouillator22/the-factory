import { NextResponse } from "next/server";
import { callLlm } from "../../../../lib/llm/call";
import { getPrisma } from "../../../../lib/prisma";
import { loadLifesiumPrompt } from "../../../../lib/lifesium/prompts";

export const dynamic = "force-dynamic";
const allowedTypes = new Set(["create_task", "update_task", "create_mission", "update_goal", "create_calendar_event"]);

export async function POST(request: Request) {
  const body = await request.json(); const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!message) return NextResponse.json({ error: "Tell Alfred what you need." }, { status: 400 });
  const prisma = getPrisma();
  try {
    const [tasks, missions, goals, calendar] = await Promise.all([
      prisma.bizTask.findMany({ where: { status: { notIn: ["fait", "annule"] } }, orderBy: [{ priority: "desc" }, { dueDate: "asc" }], take: 15, select: { id: true, title: true, description: true, status: true, priority: true, dueDate: true } }),
      prisma.lifeMission.findMany({ where: { status: { in: ["proposed", "active"] } }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, title: true, domain: true, status: true, expiresAt: true } }),
      prisma.lifeGoal.findMany({ where: { status: "active" }, select: { key: true, metric: true, target: true, direction: true, horizonMonths: true } }),
      prisma.bizCalendarEvent.findMany({ where: { start: { gte: new Date() } }, orderBy: { start: "asc" }, take: 12, select: { title: true, start: true, end: true } }),
    ]);
    const context = Array.isArray(body.history) ? body.history.slice(-8).map((item: any) => ({ role: item.role === "assistant" ? "assistant" : "user", text: String(item.text || "").slice(0, 700) })) : [];
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", dateStyle: "full" }).format(new Date());
    const result = await callLlm({ agentName: "lifesium-alfred", modelId: "openai_gpt4o_mini", trigger: "alfred-chat", inputRef: { messageLength: message.length }, systemPrompt: `${await loadLifesiumPrompt("alfred")}\n\nCurrent local date: ${today} (Asia/Bangkok). Use only the listed task IDs and goal metrics. For work planning, prefer The Factory and Lifesium product work. Return strict JSON {"reply":"...","actions":[...]}. Each action must use a type from create_task, update_task, create_mission, update_goal, create_calendar_event. Use camelCase fields: title, description, dueDate, priority, taskId, status, giverKey, domain, proof, xp, points, metric, target, direction, start, end. Calendar timestamps must be ISO 8601 with timezone offset. Calendar changes remain pending for the human confirmation UI.`, userMessages: [{ role: "user", content: JSON.stringify({ history: context, message, facts: { tasks, missions, goals, upcomingEvents: calendar } }) }], maxTokens: 1500, temperature: 0.4 });
    const parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    const actions = (Array.isArray(parsed.actions) ? parsed.actions : []).filter((action: any) => action && allowedTypes.has(action.type)).slice(0, 3).map((action: any) => Object.fromEntries(Object.entries(action).filter(([key]) => ["type", "title", "description", "dueDate", "priority", "taskId", "status", "giverKey", "domain", "proof", "xp", "points", "metric", "target", "direction", "start", "end"].includes(key))));
    return NextResponse.json({ reply: String(parsed.reply || "What would you like me to move forward?"), actions, modelName: result.modelName, costUsd: result.costUsd });
  } catch (error) {
    const detail = String(error);
    return NextResponse.json({ error: detail.includes("Budget") ? "Alfred has reached the configured AI budget." : "Alfred could not reach the configured GPT provider. Check AI provider settings." }, { status: detail.includes("Budget") ? 429 : 503 });
  }
}
