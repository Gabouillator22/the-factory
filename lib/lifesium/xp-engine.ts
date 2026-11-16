import { getPrisma } from "../prisma";
import { rankForLevel, xpToNext } from "./ranks";

export type XpInput = { sourceType: string; sourceId: string; domain: string; xpDelta: number; pointsDelta: number; verified: boolean; reason: string };

export async function awardXp(input: XpInput) {
  if (input.xpDelta < 0 || input.pointsDelta < 0) throw new Error("Lifesium rewards cannot be negative");
  const prisma = getPrisma();
  const result = await prisma.$transaction(async (tx) => {
    try { await tx.lifeXpEvent.create({ data: { id: crypto.randomUUID(), ...input } }); }
    catch (error: any) { if (error?.code !== "P2002") throw error; }
    const totals = await tx.lifeXpEvent.aggregate({ _sum: { xpDelta: true, pointsDelta: true } });
    const current = await tx.lifeCharacter.findUnique({ where: { id: "main" } });
    const xp = Number(totals._sum.xpDelta || 0);
    const totalPoints = Number(totals._sum.pointsDelta || 0);
    let level = current?.level || 1;
    while (xp >= xpToNext(level)) level += 1;
    const rankTitle = rankForLevel(level);
    const character = await tx.lifeCharacter.upsert({ where: { id: "main" }, create: { id: "main", codename: "Gabriel", level, xp, totalPoints, rankTitle }, update: { level, xp, totalPoints, rankTitle } });
    if (level > (current?.level || 1)) await tx.notification.create({ data: { id: crypto.randomUUID(), kind: "level_up", payload: { level, rankTitle } } });
    return { character, levelUp: level > (current?.level || 1), nextLevelXp: xpToNext(level) };
  });
  if (input.sourceType !== "story_mission") {
    const { evaluateStoryMissions } = await import("./story");
    await evaluateStoryMissions().catch((error) => console.error("[lifesium-story] evaluation failed", error));
  }
  return result;
}
