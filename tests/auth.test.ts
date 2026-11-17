import assert from "node:assert/strict";
import { createSessionToken, verifySessionToken, sameOrigin } from "../lib/auth/session";

process.env.SESSION_SECRET = "test-session-key-that-is-long-enough-for-unit-tests";
const now = Date.now();
const token = createSessionToken(now);
assert.equal(verifySessionToken(token, now + 1_000), true);
assert.equal(verifySessionToken(token, now + 31 * 86400000), false);
assert.equal(verifySessionToken(`${token}x`, now), false);
assert.equal(sameOrigin(new Request("https://life.example/api/auth/login", { headers: { host: "life.example", origin: "https://life.example" } })), true);
assert.equal(sameOrigin(new Request("https://life.example/api/auth/login", { headers: { host: "life.example", origin: "https://attacker.example" } })), false);
assert.equal(sameOrigin(new Request("https://life.example/api/auth/login", { headers: { host: "life.example" } })), false);
console.log("PASS signed sessions, expiry, tampering, and same-origin checks");
