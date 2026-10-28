const allowedTypes = new Set(["trigger", "start", "message", "ai_reply", "condition", "collect_input", "delay", "tag", "follower_gate", "public_reply", "end"]);

export function validateFlow(value: unknown): { ok: true; flow: { nodes: any[]; edges: any[] } } | { ok: false; error: string } {
  if (!value || typeof value !== "object") return { ok: false, error: "Flow must be an object." };
  const candidate = value as any;
  if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges) || candidate.nodes.length < 1 || candidate.nodes.length > 30) return { ok: false, error: "Flow must contain 1–30 nodes and an edge list." };
  const ids = new Set<string>();
  for (const node of candidate.nodes) {
    if (!node || typeof node.id !== "string" || !node.id.trim() || ids.has(node.id)) return { ok: false, error: "Every node needs a unique id." };
    if (!allowedTypes.has(String(node.type || ""))) return { ok: false, error: `Unsupported flow node type: ${String(node.type || "(empty)")}.` };
    if (node.data != null && (typeof node.data !== "object" || Array.isArray(node.data))) return { ok: false, error: `Node ${node.id} has invalid data.` };
    ids.add(node.id);
  }
  for (const edge of candidate.edges) if (!ids.has(String(edge?.source)) || !ids.has(String(edge?.target))) return { ok: false, error: "Every connection must point to existing nodes." };
  return { ok: true, flow: { nodes: candidate.nodes, edges: candidate.edges } };
}
