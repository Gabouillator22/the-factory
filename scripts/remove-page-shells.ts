import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { glob } from "node:fs/promises";

const roots = ["app", "components"];

async function main() {
  let changed = 0;
  for (const root of roots) {
    for await (const relative of glob(`${root}/**/*.{ts,tsx}`)) {
      const file = path.join(process.cwd(), relative);
      if (relative === "app/(game)/layout.tsx" || relative === "components/factory-shell.tsx") continue;
      const source = await readFile(file, "utf8");
      if (!source.includes("FactoryShell")) continue;
      const next = source
        .replace(/import\s*\{\s*FactoryShell\s*\}\s*from\s*["'][^"']+factory-shell["'];?\s*/g, "")
        .replace(/<FactoryShell>/g, "<>")
        .replace(/<\/FactoryShell>/g, "</>");
      if (next !== source) {
        await writeFile(file, next);
        changed += 1;
      }
    }
  }
  console.log(`Removed local FactoryShell mounts from ${changed} files.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
