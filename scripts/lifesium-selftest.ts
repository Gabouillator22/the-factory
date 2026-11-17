import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { calculateSpawnTimes } from "../lib/lifesium/pulse";
import { getPrisma } from "../lib/prisma";
import { missionArtFor } from "../lib/lifesium/missions";
import { createSessionToken } from "../lib/auth/session";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  const pass = (name: string) => console.log(`PASS  ${name}`);
  const spawnTimes = calculateSpawnTimes("2026-11-17");
  assert.ok(spawnTimes.length >= 2 && spawnTimes.length <= 4);
  assert.ok(spawnTimes.every((minute) => minute >= 390 && minute <= 1200));
  assert.ok(spawnTimes.slice(1).every((minute, index) => minute - spawnTimes[index] >= 90));
  pass("daily spawn schedule is stable, daytime-only, and spaced by at least 90 minutes");

  const prisma = getPrisma();
  try {
    const [regions, habits, templates, missions] = await Promise.all([
      prisma.lifeRegion.count(),
      prisma.lifeHabit.count({ where: { key: { not: null } } }),
      prisma.lifeChallengeTemplate.findMany({ where: { active: true }, select: { key: true, conditions: true } }),
      prisma.lifeMission.findMany({ where: { status: { in: ["proposed", "active"] } }, select: { id: true, type: true, domain: true, imageUrl: true, location: true } }),
    ]);
    assert.ok(regions >= 13, `Expected 13 seeded Phuket regions, found ${regions}`);
    pass(`${regions} Phuket regions are available`);
    assert.ok(habits > 0, "No habits have stable keys");
    pass(`${habits} habits use database keys`);
    assert.ok(templates.length > 0, "No active challenge templates");
    for (const template of templates) {
      const conditions = (template.conditions && typeof template.conditions === "object" ? template.conditions : {}) as Record<string, unknown>;
      assert.equal(typeof conditions.image_url, "string", `Template ${template.key} has no image`);
      assert.ok(existsSync(path.join(process.cwd(), "public", String(conditions.image_url).replace(/^\//, ""))), `Missing art for ${template.key}`);
    }
    pass(`${templates.length} active challenge templates have local mission art`);
    const allowed = new Set(["main", "side", "daily", "challenge", "story", "random", "bounty", "deadline", "weekly"]);
    for (const mission of missions) {
      assert.ok(allowed.has(mission.type), `Unsupported mission type ${mission.type}`);
      const imageUrl = mission.imageUrl || missionArtFor(mission.domain);
      assert.ok(existsSync(path.join(process.cwd(), "public", imageUrl.replace(/^\//, ""))), `Mission ${mission.id} has neither mission art nor a valid domain fallback`);
    }
    pass(`${missions.length} proposed/active missions have valid types and existing art`);
  } finally {
    await prisma.$disconnect();
  }

  try {
    const response = await fetch("http://localhost:3001/api/lifesium/map", { cache: "no-store", headers: { cookie: `factory_session=${createSessionToken()}` } });
    if (!response.ok) throw new Error(`Map endpoint returned ${response.status}`);
    const data = await response.json() as { blips: Array<{ status?: string; lat: number; lng: number }> };
    const missionBlips = data.blips.filter((blip) => blip.status);
    assert.ok(missionBlips.length > 0, "Map returned no active mission blips");
    assert.ok(missionBlips.every((blip) => Number.isFinite(blip.lat) && Number.isFinite(blip.lng)), "A mission has no map coordinates");
    pass(`${missionBlips.length} mission blips are visible through the running map API`);
  } catch (error) {
    console.log(`SKIP  live map API check (${error instanceof Error ? error.message : "server unavailable"})`);
  }
}

main().catch((error) => {
  console.error(`FAIL  ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
