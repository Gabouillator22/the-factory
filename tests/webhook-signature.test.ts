import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyMetaWebhookSignature } from "../lib/dm/webhook-signature";

const body = Buffer.from(JSON.stringify({ object: "instagram", entry: [{ id: "test_account_1" }] }));
const secret = "synthetic-test-secret";
const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
assert.equal(verifyMetaWebhookSignature(body, signature, secret), true);
assert.equal(verifyMetaWebhookSignature(Buffer.from(`${body.toString()} `), signature, secret), false);
assert.equal(verifyMetaWebhookSignature(body, "sha256=invalid", secret), false);
assert.equal(verifyMetaWebhookSignature(body, signature, ""), false);
console.log("Webhook signature tests passed.");
