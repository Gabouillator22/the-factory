import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../../lib/prisma";
import { today } from "../../../../../../lib/lifesium/clock";
import { awardXp } from "../../../../../../lib/lifesium/xp-engine";
import { runMorningProtocol } from "../../../../../../lib/lifesium/story";
import { CAPTURE_WINDOW_MS, MIN_CONFIDENCE, habitDomain } from "../../../../../../lib/lifesium/vision";
import { captureCategoryAllows, isCaptureCategory } from "../../../../../../lib/lifesium/capture-policy";

export const dynamic = "force-dynamic";

/** Validates only what the vision agent suggested for this capture. The client can pick among the suggestions, never add its own. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json().catch(() => ({}));
  const prisma = getPrisma();
  const capture = await prisma.lifeCapture.findUnique({ where: { id: params.id } });
  if (!capture) return NextResponse.json({ error: "Capture not found" }, { status: 404 });
  if (Array.isArray(capture.usedFor) && capture.usedFor.length) return NextResponse.json({ error: "Capture already applied." }, { status: 409 });
  if (Date.now() - capture.takenAt.getTime() > CAPTURE_WINDOW_MS) return NextResponse.json({ error: "This capture is outside the 2-hour validation window." }, { status: 422 });
  const analysis = (capture.analysis || {}) as any;
  if (!analysis.rewardsAllowed && analysis.phase !== "start") return NextResponse.json({ error: "Choose a category to link this photo to a mission or habit." }, { status: 422 });
  const flags: string[] = Array.isArray(analysis.flags) ? analysis.flags : [];
  const confidence = Number(capture.confidence);

  // Photo taken when a mission starts: recorded as evidence, no reward.
  if (analysis.phase === "start" && analysis.missionId) {
    if (confidence < 0.4 || flags.some((f) => ["stock_photo", "screenshot", "vision_unavailable"].includes(f))) return NextResponse.json({ error: "Not clear enough to record the start of this mission. Retake the photo." }, { status: 422 });
    const mission = await prisma.lifeMission.findUnique({ where: { id: analysis.missionId } });
    if (!mission || mission.status !== "active") return NextResponse.json({ error: "Accept the mission before recording its start." }, { status: 409 });
    const applied = [{ type: "mission_start", id: mission.id, title: mission.title }];
    await prisma.lifeCapture.update({ where: { id: capture.id }, data: { usedFor: applied } });
    return NextResponse.json({ applied, rejected: [] });
  }

  if (confidence < MIN_CONFIDENCE) return NextResponse.json({ error: "Not clear enough to validate anything." }, { status: 422 });
  const suggestions: any[] = Array.isArray(analysis.suggestions) ? analysis.suggestions : [];
  const requested: any[] = Array.isArray(body.suggestions) ? body.suggestions : [];
  const category = analysis.categoryChosen && isCaptureCategory(analysis.category) ? analysis.category : null;
  const allowed = requested.filter((item) => suggestions.some((s) => s.type === item?.type && s.id === item?.id));
  const day = new Date(`${today()}T00:00:00Z`);
  const applied: any[] = [], rejected: any[] = [];

  for (const item of allowed) {
    if (item.type === "habit") {
      const habit = await prisma.lifeHabit.findUnique({ where: { id: item.id } });
      if (!habit || !habit.active) { rejected.push({ ...item, reason: "Habit is not active." }); continue; }
      if (category && !captureCategoryAllows(category, { type: "habit", category: habit.category, title: habit.name })) { rejected.push({ ...item, reason: "This habit does not match the category you chose." }); continue; }
      const sameCategory = await prisma.lifeHabit.findMany({ where: { category: habit.category }, select: { id: true } });
      const already = await prisma.lifeHabitLog.count({ where: { day, habitId: { in: sameCategory.map((h) => h.id) } } });
      if (already) { rejected.push({ ...item, reason: `Already validated today for ${habit.category}.` }); continue; }
      try {
        const log = await prisma.lifeHabitLog.create({ data: { id: crypto.randomUUID(), habitId: habit.id, day, captureId: capture.id, verified: true } });
        await awardXp({ sourceType: "habit_log", sourceId: log.id, domain: habitDomain(habit.category), xpDelta: habit.xpPerCompletion, pointsDelta: habit.pointsPerCompletion, verified: true, reason: `Habit validated by photo: ${habit.name}` });
        applied.push({ type: "habit", id: habit.id, title: habit.name, xp: habit.xpPerCompletion });
      } catch (error: any) { if (error?.code === "P2002") rejected.push({ ...item, reason: "Already logged today." }); else throw error; }
    }
    if (item.type === "mission") {
      const mission = await prisma.lifeMission.findUnique({ where: { id: item.id } });
      if (!mission || mission.status !== "active") { rejected.push({ ...item, reason: "Mission is not active." }); continue; }
      if (category && !captureCategoryAllows(category, { type: "mission", domain: mission.domain, title: mission.title })) { rejected.push({ ...item, reason: "This mission does not match the category you chose." }); continue; }
      if (mission.proof === "two_photos") {
        const starts = await prisma.lifeCapture.findMany({ where: { takenAt: { gte: mission.acceptedAt || new Date(0), lt: capture.takenAt } }, orderBy: { takenAt: "asc" } });
        const start = starts.find((c) => (c.analysis as any)?.phase === "start" && (c.analysis as any)?.missionId === mission.id && Array.isArray(c.usedFor) && c.usedFor.length);
        if (!start) { rejected.push({ ...item, reason: "This mission needs a start photo first." }); continue; }
        if (capture.takenAt.getTime() - start.takenAt.getTime() < 10 * 60_000) { rejected.push({ ...item, reason: "The finish photo must be at least 10 minutes after the start photo." }); continue; }
      }
      await prisma.lifeMission.update({ where: { id: mission.id }, data: { status: "completed", verified: true, completedAt: new Date() } });
      await awardXp({ sourceType: "mission", sourceId: mission.id, domain: mission.domain, xpDelta: mission.xpReward, pointsDelta: mission.pointsReward, verified: true, reason: `Mission validated by photo: ${mission.title}` });
      await prisma.lifeCast.update({ where: { key: mission.giverKey }, data: { affinity: { increment: 1 } } }).catch(() => null);
      applied.push({ type: "mission", id: mission.id, title: mission.title, xp: mission.xpReward, points: mission.pointsReward });
    }
  }
  if (!applied.length) return NextResponse.json({ error: rejected[0]?.reason || "Nothing to validate from this photo.", rejected }, { status: 422 });
  await prisma.lifeCapture.update({ where: { id: capture.id }, data: { usedFor: applied } });
  const protocol = applied.some((a) => a.type === "habit") ? await runMorningProtocol().catch(() => null) : null;
  return NextResponse.json({ applied, rejected, protocol });
}
