// Regression test: nothing can be validated with a forged or invented capture. Read-only against the database.
import dotenv from "dotenv";
import { sanitizeVision, validateImage } from "../lib/lifesium/vision";
import { captureCategoryAllows, categoryForCaptureKind, resolveCaptureCategory } from "../lib/lifesium/capture-policy";
dotenv.config({ path: ".env.local", quiet: true });

let failures = 0;
const check = (name: string, condition: boolean, extra = "") => { console.log(condition ? "PASS" : "FAIL", name, extra); if (!condition) failures += 1; };
const request = (body: unknown, method = "POST") => new Request("http://localhost/test", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function main() {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
  check("valid jpeg accepted", validateImage(jpeg, "image/jpeg").ok);
  check("text file declared as jpeg rejected", !validateImage(Buffer.from("not an image at all"), "image/jpeg").ok);
  check("unsupported type rejected", !validateImage(jpeg, "application/pdf").ok);
  check("oversized photo rejected", !validateImage(Buffer.concat([jpeg, Buffer.alloc(1_600_000)]), "image/jpeg").ok);
  const context = { habits: [{ id: "h1", name: "Diet 100%" }], missions: [{ id: "m1", title: "Cold Call" }] };
  const a = sanitizeVision({ kind: "meal", confidence: 0.9, suggestions: [{ type: "habit", id: "h1", confidence: 0.95 }, { type: "habit", id: "INVENTED", confidence: 1 }, { type: "mission", id: "m1" }] }, context);
  check("model cannot invent ids", a.suggestions.length === 2 && !a.suggestions.some((s) => s.id === "INVENTED"));
  check("suggestion confidence capped by overall", a.suggestions.every((s) => s.confidence <= 0.9));
  check("screenshot flag keeps confidence under 0.6", sanitizeVision({ confidence: 0.95, flags: ["screenshot"] }, context).confidence < 0.6);
  check("garbage output yields no validation", sanitizeVision(null, context).suggestions.length === 0);
  check("selected category is preserved when vision disagrees", sanitizeVision({ kind: "gym", confidence: 0.9 }, context, "meal").kind === "meal");
  check("place category cannot validate a habit", !captureCategoryAllows("Social", { type: "habit", category: "gym", title: "Workout" }));
  check("place category cannot validate a mission by default", !captureCategoryAllows("Social", { type: "mission", domain: "business", title: "Quarterly planning" }));
  check("work category matches business habits", captureCategoryAllows("Work", { type: "habit", category: "business", title: "Client outreach" }));
  check("legacy nutrition capture opens as Food", categoryForCaptureKind("nutrition") === "Food");
  check("missing category resolves to Other with no rewards", resolveCaptureCategory(null).category === "Other" && !resolveCaptureCategory(null).rewardsAllowed);
  check("chosen Social category remains user-owned", resolveCaptureCategory("Social").category === "Social");

  const captures = await import("../app/api/lifesium/captures/route");
  const asJson = await captures.POST(request({ imageUrl: "https://evil.example/x.jpg", analysis: { suggestions: [{ type: "habit", id: "x" }] }, confidence: 1 }));
  check("JSON capture with client-made analysis refused", asJson.status === 400, `status ${asJson.status}`);
  const form = new FormData();
  form.append("file", new Blob([Buffer.from("<html>not a photo</html>")], { type: "image/jpeg" }), "x.jpg");
  const fake = await captures.POST(new Request("http://localhost/test", { method: "POST", body: form }));
  check("fake photo file refused", fake.status === 400, `status ${fake.status}`);
  const apply = await import("../app/api/lifesium/captures/[id]/apply/route");
  const unknown = await apply.POST(request({ suggestions: [{ type: "habit", id: "x" }] }), { params: { id: "does-not-exist" } });
  check("apply on unknown capture refused", unknown.status === 404, `status ${unknown.status}`);

  const { getPrisma } = await import("../lib/prisma");
  const habit = await getPrisma().lifeHabit.findFirst({ where: { proof: "photo", active: true } });
  if (habit) {
    const log = await import("../app/api/lifesium/habits/[id]/log/route");
    const fake = await log.POST(request({ captureId: "fake-capture-id" }), { params: { id: habit.id } });
    check("habit log with made-up captureId refused", fake.status === 404, `status ${fake.status}`);
    const none = await log.POST(request({}), { params: { id: habit.id } });
    check("photo habit without a capture refused", none.status === 400, `status ${none.status}`);
  }
  const mission = await getPrisma().lifeMission.findFirst({ where: { status: "active" } });
  if (mission) {
    const route = await import("../app/api/lifesium/missions/[id]/route");
    const fake = await route.PATCH(request({ action: "complete", captureId: "fake-capture-id" }, "PATCH"), { params: { id: mission.id } });
    check("mission complete with made-up captureId refused", fake.status === 404, `status ${fake.status}`);
  }
  process.exit(failures ? 1 : 0);
}
main().catch((error) => { console.error("ERROR", String(error?.message || error).slice(0, 300)); process.exit(2); });
