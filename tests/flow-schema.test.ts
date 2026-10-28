import assert from "node:assert/strict";
import { validateFlow } from "../lib/dm/flow-schema";

assert.equal(validateFlow({ nodes: [{ id: "start", type: "start", data: {} }, { id: "reply", type: "message", data: { text: "Hello" } }], edges: [{ source: "start", target: "reply" }] }).ok, true);
assert.equal(validateFlow({ nodes: [{ id: "x", type: "send_money" }], edges: [] }).ok, false);
assert.equal(validateFlow({ nodes: [{ id: "x", type: "message" }, { id: "x", type: "end" }], edges: [] }).ok, false);
assert.equal(validateFlow({ nodes: [{ id: "x", type: "message" }], edges: [{ source: "x", target: "missing" }] }).ok, false);
console.log("Flow schema validation tests passed.");
