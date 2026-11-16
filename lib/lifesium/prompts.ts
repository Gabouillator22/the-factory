import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.join(process.cwd(), "prompts", "lifesium");
export async function loadLifesiumPrompt(agent: string, castKeys: string[] = []) {
  const safeAgent = agent.replace(/[^a-z-]/g, "");
  const paths = [path.join(root, "agents", `${safeAgent}.md`), path.join(root, "narrative-arc.md"), ...castKeys.map((key) => path.join(root, "cast", `${key.replace(/[^a-z0-9_-]/gi, "")}.md`))];
  const sections = await Promise.all(paths.map((file) => readFile(file, "utf8").catch(() => "")));
  return sections.filter(Boolean).join("\n\n---\n\n");
}
