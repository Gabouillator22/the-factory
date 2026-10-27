import { getPrisma } from "./prisma";
import { runClaude } from "./anthropic";

export async function generateDailyBrief(trigger = "manual:daily-brief") {
  const prisma = getPrisma();
  const now = new Date();
  const key = `daily_brief_${now.toISOString().slice(0, 10)}`;
  const [pieces, ideas, scrapes, goal] = await Promise.all([
    prisma.piece.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.idea.count({ where: { deletedAt: null, score: null } }),
    prisma.scrapedPost.count({ where: { aiAnalyzedAt: null } }),
    prisma.goal.findFirst({
      where: { period: "day", startDate: { lte: now }, endDate: { gte: now } },
    }),
  ]);
  const output = await runClaude({
    model: "sonnet",
    agentName: "daily-brief",
    trigger,
    inputRef: { key },
    system:
      'You are The Factory operating chief. Write in concise English. Return JSON only: {"body":string,"nextActions":string[]}. Keep the body under 10 short lines and return at most 5 concrete actions.',
    prompt: `Pipeline: ${JSON.stringify(pieces)}. Unscored pillars: ${ideas}. Unanalysed scraped posts: ${scrapes}. Daily goal: ${JSON.stringify(goal)}.`,
  });
  const value = JSON.parse(output.text.replace(/```json|```/g, "").trim());
  const payload = {
    generatedAt: now.toISOString(),
    body: value.body,
    nextActions: value.nextActions || [],
  };
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: payload },
    update: { value: payload },
  });
  return payload;
}
