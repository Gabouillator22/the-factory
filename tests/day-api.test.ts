import assert from "node:assert/strict";
import { POST as goalsRead } from "../app/api/lifesium/day/goals-read/route";
import { PUT as saveFive } from "../app/api/lifesium/day/five/route";
import { POST as saveProof } from "../app/api/lifesium/day/proof/route";
import { PUT as setup } from "../app/api/lifesium/day/setup/route";

const request = (url: string, method: string, body: unknown) => new Request(`http://localhost${url}`, {
  method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});

async function status(response: Response, code: number) {
  assert.equal(response.status, code, `expected HTTP ${code}, got ${response.status}: ${await response.clone().text()}`);
}

async function main() {
  await status(await goalsRead(request("/api/lifesium/day/goals-read", "POST", { pct: 100, points: 999, completedAt: "2026-11-19" })), 400);
  await status(await saveFive(request("/api/lifesium/day/five", "PUT", { date: "2026-11-18", pct: 100, items: [] })), 400);
  await status(await saveFive(request("/api/lifesium/day/five", "PUT", { date: "2099-01-01", items: [{ title: "future", source: "manual" }] })), 400);
  await status(await saveFive(request("/api/lifesium/day/five", "PUT", { date: "2026-11-18", items: Array.from({ length: 6 }, (_, i) => ({ title: `Action ${i}`, source: "manual" })) })), 400);
  await status(await saveProof(request("/api/lifesium/day/proof", "POST", { captureId: "x", date: "2026-11-18" })), 400);
  await status(await setup(request("/api/lifesium/day/setup", "PUT", { pct: 100 })), 400);
  console.log("daily API input guards passed");
}

void main();
