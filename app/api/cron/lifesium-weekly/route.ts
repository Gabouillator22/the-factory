import { NextResponse } from "next/server";
import { cronError } from "../../../../lib/cron";
import { getPrisma } from "../../../../lib/prisma";
import { callLlm } from "../../../../lib/llm/call";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma();
  const now = new Date();
  const timezone = process.env.LIFESIUM_TZ || "Asia/Bangkok";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const current = new Date(`${parts}T00:00:00Z`);
  const day = (current.getUTCDay() + 6) % 7;
  const monday = new Date(+current - day * 86400000);
  const week = monday.toISOString().slice(0, 10);
  const existing = await prisma.notification.findFirst({ where: { kind: "weekly_bulletin", payload: { path: ["week"], equals: week } } });
  if (existing) return NextResponse.json({ id: existing.id, alreadyExists: true });
  const since = new Date(+now - 7 * 86400000);
  const [xp, missions, clients, payments, pieces, rivals] = await Promise.all([
    prisma.lifeXpEvent.findMany({ where: { createdAt: { gte: since } }, select: { domain: true, pointsDelta: true } }),
    prisma.lifeMission.findMany({ where: { completedAt: { gte: since } }, select: { title: true, status: true, verified: true } }),
    prisma.bizClient.findMany({ where: { status: "actif", updatedAt: { gte: since } }, select: { name: true } }),
    prisma.bizPayment.findMany({ where: { status: "paye", paidDate: { gte: since } }, select: { amountCents: true, currency: true } }),
    prisma.piece.findMany({ where: { status: "posted", publishedAt: { gte: since } }, select: { title: true } }),
    prisma.lifeRivalEvent.findMany({ where: { createdAt: { gte: since } }, select: { rivalKey: true, points: true } }),
  ]);
  const facts = { week, xpByDomain: Object.fromEntries([...new Set(xp.map((x) => x.domain))].map((domain) => [domain, xp.filter((x) => x.domain === domain).reduce((sum, x) => sum + x.pointsDelta, 0)])), missions, clients, paid: payments, published: pieces, rivals };
  let bulletin: { headline: string; briefs: string[]; castQuote: string; rivalComplaint: string };
  try {
    const output = await callLlm({ agentName: "lifesium-director", modelId: "openai_gpt4o_mini", trigger: "lifesium-weekly", systemPrompt: "Produce JSON only. Satirical in-world Lifesium TV news about Gabriel, based strictly on the supplied facts. Never claim real-world news or events. Keys: headline, briefs (exactly four), castQuote, rivalComplaint.", userMessages: [{ role: "user", content: JSON.stringify(facts) }], maxTokens: 600, temperature: 0.4 });
    bulletin = JSON.parse(output.text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    if (!bulletin.headline || !Array.isArray(bulletin.briefs) || bulletin.briefs.length !== 4) throw new Error("Invalid bulletin format");
  } catch (error) {
    console.error("[lifesium-weekly]", error);
    return NextResponse.json({ error: "Bulletin generation failed" }, { status: 502 });
  }
  const item = await prisma.notification.create({ data: { kind: "weekly_bulletin", payload: { week, ...bulletin, facts } } });
  return NextResponse.json({ id: item.id, week });
}
