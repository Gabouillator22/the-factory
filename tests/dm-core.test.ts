import assert from "node:assert/strict";
import { canSendInstagramMessage, matchesInstagramTrigger, normalizeInstagramEvent } from "../lib/dm/events";

const now = new Date("2026-10-28T12:00:00.000Z");
const comment = normalizeInstagramEvent({ field: "comments", value: { id: "comment-1", text: "GUIDÉ", from: { id: "test_user_1", username: "synthetic_user" }, media: { id: "media-1" }, timestamp: now.getTime() } }, now)!;
assert.equal(comment.kind, "comment");
assert.equal(comment.commentId, "comment-1");
assert.equal(comment.senderId, "test_user_1");
assert.equal(matchesInstagramTrigger({ triggerType: "comment_keyword", triggerConfig: { keywords: ["guide"], match: "exact", mediaIds: ["media-1"] } }, comment), true);
assert.equal(matchesInstagramTrigger({ triggerType: "comment_keyword", triggerConfig: { keyword: "guide", match: "contains", mediaIds: ["other"] } }, comment), false);

const postback = normalizeInstagramEvent({ field: "messages", value: { sender: { id: "test_user_2" }, timestamp: now.getTime(), message: { mid: "mid-1", text: "hello", postback: { title: "Get it", payload: "GET_GUIDE" } } } }, now)!;
assert.equal(postback.kind, "postback");
assert.equal(postback.text, "GET_GUIDE");
assert.equal(matchesInstagramTrigger({ triggerType: "postback", triggerConfig: { keywords: ["get_guide"], match: "exact" } }, postback), true);

const storyMention = normalizeInstagramEvent({ field: "messages", value: { sender: { id: "test_user_3" }, message: { mid: "mid-story", attachments: [{ type: "story_mention", payload: { url: "synthetic" } }] } } }, now)!;
assert.equal(storyMention.kind, "story_mention");
const referral = normalizeInstagramEvent({ field: "messages", value: { sender: { id: "test_user_4" }, message: { mid: "mid-ref", referral: { ref: "REF123" } } } }, now)!;
assert.equal(referral.kind, "referral");
assert.equal(referral.referralCode, "REF123");
assert.equal(normalizeInstagramEvent({ field: "messages", value: { message: { text: "no sender" } } }, now), null);

assert.equal(canSendInstagramMessage({ mode: "message", lastInboundAt: new Date(now.getTime() - 23 * 60 * 60 * 1000), now }).allowed, true);
assert.equal(canSendInstagramMessage({ mode: "message", lastInboundAt: new Date(now.getTime() - 25 * 60 * 60 * 1000), now }).allowed, false);
assert.equal(canSendInstagramMessage({ mode: "private_reply", commentId: "c1", commentAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000), now }).allowed, true);
assert.equal(canSendInstagramMessage({ mode: "private_reply", commentId: "c1", commentAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000), now }).allowed, false);
assert.equal(canSendInstagramMessage({ mode: "message", lastInboundAt: now, optedOut: true, now }).allowed, false);
console.log("DM core normalization, matching, and send-window tests passed.");
