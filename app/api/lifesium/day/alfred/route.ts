import { NextResponse } from "next/server";
import { callLlm } from "../../../../../lib/llm/call";
import { loadLifesiumPrompt } from "../../../../../lib/lifesium/prompts";
import { dailyBundle, dayKey, validDayKey } from "../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !["message", "date"].includes(key)) || typeof body.message !== "string" || body.message.length > 500 || !validDayKey(body.date)) {
    return NextResponse.json({ error: "Send a short request and a valid plan date." }, { status: 400 });
  }
  const today = dayKey(), tomorrow = new Date(`${today}T00:00:00+07:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(tomorrow);
  if (body.date !== tomorrowKey) return NextResponse.json({ error: "Alfred can suggest tomorrow's plan only." }, { status: 400 });
  try {
    const context = await dailyBundle(today);
    const calendar = context.calendar.filter((event: { start: string }) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(event.start)) === tomorrowKey);
    const result = await callLlm({
      agentName: "lifesium-alfred", trigger: "daily-five-suggestion", inputRef: { date: tomorrowKey },
      systemPrompt: `${await loadLifesiumPrompt("alfred")}\n\nCreate a practical plan for the requested date from the context. Return only strict JSON: {"items":[{"title":"..."}]}. Give one to five concise actions, most important first. Do not claim to save anything. No fitness prescriptions.`,
      userMessages: [{ role: "user", content: JSON.stringify({ date: tomorrowKey, request: body.message || "Plan tomorrow's five, biggest first.", directions: context.directions, morning: context.morning, todayActions: context.five, calendar, missions: context.missions }) }],
      maxTokens: 900, temperature: 0.35,
    });
    const parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    const items = (Array.isArray(parsed.items) ? parsed.items : []).map((item: any) => ({ title: typeof item?.title === "string" ? item.title.trim().slice(0, 160) : "", source: "manual" as const })).filter((item: { title: string }) => item.title).slice(0, 5);
    if (!items.length) return NextResponse.json({ error: "Alfred returned no actions. Add your own." }, { status: 502 });
    return NextResponse.json({ items, date: tomorrowKey, saved: false });
  } catch (error) {
    const detail = String(error);
    return NextResponse.json({ error: detail.includes("Budget") ? "Alfred has reached the configured AI budget." : "Alfred could not reach the configured GPT provider." }, { status: detail.includes("Budget") ? 429 : 503 });
  }
}
