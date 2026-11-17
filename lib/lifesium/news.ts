import { getPrisma } from "../prisma";
import { callLlm } from "../llm/call";
import { loadLifesiumPrompt } from "./prompts";
import { safeFetch } from "../safe-fetch";

type FeedItem = { sourceId: string; url: string; title: string; publishedAt?: Date; summary?: string };
const decode = (value: string) => value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
function tag(block: string, name: string) { const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i")); return match ? decode(match[1]) : ""; }
function parseFeed(xml: string, sourceId: string): FeedItem[] {
  const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]);
  return blocks.map((block) => {
    const linkAttr = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/?\s*>/i)?.[1];
    const url = tag(block, "link") || linkAttr || tag(block, "guid" ) || "";
    const date = tag(block, "pubDate") || tag(block, "published") || tag(block, "updated");
    return { sourceId, url, title: tag(block, "title"), publishedAt: date ? new Date(date) : undefined, summary: tag(block, "description") || tag(block, "summary") || tag(block, "content:encoded") };
  }).filter((item) => item.url.startsWith("https://") && item.title).slice(0, 12);
}

async function pullSource(source: { id: string; kind: string; url: string }): Promise<FeedItem[]> {
  const response = await safeFetch(source.url, { headers: { "user-agent": "Lifesium Newsroom/1.0" }, timeoutMs: 8000, maxBytes: 1_000_000 });
  if (!response.ok) throw new Error(`Source ${source.id}: HTTP ${response.status}`);
  if (source.kind === "hn") {
    const ids: number[] = (await response.json()).slice(0, 14);
    const stories = await Promise.all(ids.slice(0, 10).map(async (id) => {
      const itemResponse = await safeFetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { timeoutMs: 5000, maxBytes: 100_000 });
      return itemResponse.ok ? itemResponse.json() : null;
    }));
    return stories.filter((item: any) => item && item.type === "story" && item.title && item.url).map((item: any) => ({ sourceId: source.id, url: item.url, title: item.title, publishedAt: new Date(item.time * 1000), summary: `${item.score || 0} points · ${item.descendants || 0} comments on Hacker News.` }));
  }
  return parseFeed(await response.text(), source.id);
}

export async function refreshLifesiumNews(force = false) {
  const prisma = getPrisma();
  const lock = await prisma.setting.findUnique({ where: { key: "lifesium_news_last_run" } });
  const lastRun = lock?.value && typeof lock.value === "object" ? Date.parse(String((lock.value as any).at || "")) : 0;
  if (!force && lastRun && Date.now() - lastRun < 25 * 60 * 1000) return { refreshed: false, reason: "recent_run" };
  await prisma.setting.upsert({ where: { key: "lifesium_news_last_run" }, create: { key: "lifesium_news_last_run", value: { at: new Date().toISOString() } }, update: { value: { at: new Date().toISOString() } } });
  const sources = await prisma.lifeNewsSource.findMany({ where: { active: true } });
  const fetched = await Promise.allSettled(sources.map((source) => pullSource(source)));
  const items = fetched.flatMap((result, index) => {
    if (result.status === "fulfilled") return result.value;
    console.error(`[lifesium-news] ${sources[index].key} unavailable`, String(result.reason)); return [];
  });
  const unique = [...new Map(items.map((item) => [item.url, item])).values()].slice(0, 20);
  if (!unique.length) return { refreshed: true, fetched: 0, scored: 0 };
  const existing = await prisma.lifeNewsItem.findMany({ where: { url: { in: unique.map((item) => item.url) } }, select: { url: true } });
  const known = new Set(existing.map((item) => item.url));
  const fresh = unique.filter((item) => !known.has(item.url));
  if (!fresh.length) return { refreshed: true, fetched: unique.length, scored: 0 };
  const date = new Date(); date.setHours(0, 0, 0, 0);
  const callsToday = await prisma.agentRun.count({ where: { createdAt: { gte: date }, agent: { name: "lifesium-newsroom" } } });
  let scores: any[] = [];
  if (callsToday < 10) {
    try {
      const result = await callLlm({ agentName: "lifesium-newsroom", modelId: "openai_gpt4o_mini", trigger: `newsroom:${new Date().toISOString().slice(0, 16)}`, systemPrompt: await loadLifesiumPrompt("newsroom"), userMessages: [{ role: "user", content: JSON.stringify(fresh.map((item, id) => ({ id, title: item.title, summary: item.summary?.slice(0, 700), source: item.sourceId, url: item.url }))) }], maxTokens: 1200, temperature: 0.2 });
      const parsed = JSON.parse(result.text.replace(/^```(?:json)?\s*|\s*```$/g, "")); scores = Array.isArray(parsed.items) ? parsed.items : [];
    } catch (error) { console.error("[lifesium-news] scoring unavailable", String(error)); }
  }
  let inserted = 0;
  for (const [index, item] of fresh.entries()) {
    const score = scores.find((entry) => entry.id === index) || {};
    const row = await prisma.lifeNewsItem.create({ data: { id: crypto.randomUUID(), sourceId: item.sourceId, url: item.url, title: item.title.slice(0, 300), publishedAt: item.publishedAt && !Number.isNaN(item.publishedAt.getTime()) ? item.publishedAt : null, rawSummary: item.summary?.slice(0, 1200) || null, score: Math.max(0, Math.min(10, Math.round(Number(score.score || 0)))), headline: String(score.headline || item.title).slice(0, 300), whyItMatters: score.why_it_matters ? String(score.why_it_matters).slice(0, 500) : null, tags: Array.isArray(score.tags) ? score.tags.slice(0, 6) : [] } });
    inserted++;
    if (row.score >= 9) {
      const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
      const breaking = await prisma.notification.count({ where: { kind: "news_breaking", createdAt: { gte: todayStart } } });
      if (breaking < 3) await prisma.notification.create({ data: { id: crypto.randomUUID(), kind: "news_breaking", payload: { title: "AI news breaking", message: row.headline, speaker_key: "hacker", url: row.url, itemId: row.id } } });
    }
  }
  return { refreshed: true, fetched: unique.length, scored: Math.min(callsToday < 10 ? 1 : 0, inserted), inserted };
}
