import { NextResponse } from "next/server";

const templates = [
  { id: "comment-keyword", name: "Comment keyword → private reply", triggerType: "comment_keyword", triggerConfig: { keyword: "GUIDE" }, flow: { nodes: [{ id: "reply", type: "message", position: { x: 320, y: 140 }, data: { label: "Send private reply", text: "Thanks for commenting. Here’s the resource you asked for." } }, { id: "end", type: "end", position: { x: 620, y: 140 }, data: { label: "End" } }], edges: [{ id: "reply-end", source: "reply", target: "end" }] } },
  { id: "keyword-dm", name: "DM keyword → helpful reply", triggerType: "keyword", triggerConfig: { keywords: ["guide"] }, flow: { nodes: [{ id: "reply", type: "message", position: { x: 320, y: 140 }, data: { label: "Reply", text: "Thanks for reaching out. What would be most useful to you?" } }, { id: "end", type: "end", position: { x: 620, y: 140 }, data: { label: "End" } }], edges: [{ id: "reply-end", source: "reply", target: "end" }] } },
  { id: "human-handoff", name: "Route a question to a person", triggerType: "keyword", triggerConfig: { keywords: ["help", "person"] }, flow: { nodes: [{ id: "handoff", type: "collect_input", position: { x: 320, y: 140 }, data: { label: "Pause for human", prompt: "A person will follow up here." } }], edges: [] } },
];

export async function GET() { return NextResponse.json({ templates }); }
