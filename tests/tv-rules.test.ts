import assert from "node:assert/strict";
import { test } from "node:test";
import { showLog, showOps, showTelemetry } from "../components/lyfe/tv/rules";

test("TV widgets disappear when their real data is absent", () => {
  assert.equal(showOps([], null, null), false);
  assert.equal(showOps([{ start: "2026-11-28T18:00:00+07:00" }]), true);
  assert.equal(showTelemetry([{ pct: 0 }, { pct: 20 }, { pct: 30 }], []), false);
  assert.equal(showTelemetry([{ pct: 10 }, { pct: 20 }, { pct: 30 }], []), true);
  assert.equal(showLog([]), false);
  assert.equal(showLog([{ type: "xp" }]), true);
});
