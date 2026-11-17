import { glob, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOTS = ["public/lifesium", "public/cast"];
const WIDTHS = [480, 960, 1440] as const;
const GENERATED = /-(480|960|1440)\.(avif|webp)$/i;
const SOURCE = /\.(jpe?g|png|webp)$/i;
const MISSION_960_LIMIT = 120 * 1024;

async function optimize(file: string) {
  const extension = path.extname(file);
  const base = file.slice(0, -extension.length);
  const input = sharp(file, { failOn: "none" }).rotate();
  const metadata = await input.metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Unreadable image: ${file}`);

  const outputs: string[] = [];
  for (const width of WIDTHS) {
    const targetWidth = Math.min(width, metadata.width);
    const resized = input.clone().resize({ width: targetWidth, withoutEnlargement: true, fit: "inside" });
    const avif = `${base}-${width}.avif`;
    const webp = `${base}-${width}.webp`;
    await mkdir(path.dirname(avif), { recursive: true });
    await Promise.all([
      resized.clone().avif({ quality: 48, effort: 6, chromaSubsampling: "4:2:0" }).toFile(avif),
      resized.clone().webp({ quality: 64, effort: 6, smartSubsample: true }).toFile(webp),
    ]);
    outputs.push(avif, webp);
  }
  return outputs;
}

async function main() {
  const files: string[] = [];
  for (const root of ROOTS) {
    for await (const file of glob(`${root}/**/*`)) {
      if (SOURCE.test(file) && !GENERATED.test(file)) files.push(file);
    }
  }
  let bytesBefore = 0;
  let bytesAfter = 0;
  const oversized: string[] = [];
  for (const file of files.sort()) {
    bytesBefore += (await stat(file)).size;
    const outputs = await optimize(file);
    for (const output of outputs) {
      const size = (await stat(output)).size;
      bytesAfter += size;
      if (file.includes("/missions/") && output.endsWith("-960.webp") && size > MISSION_960_LIMIT) {
        oversized.push(`${output} (${Math.ceil(size / 1024)} KiB)`);
      }
    }
    console.log(`optimized ${file}`);
  }
  console.log(`sources: ${(bytesBefore / 1024 / 1024).toFixed(2)} MiB`);
  console.log(`variants: ${(bytesAfter / 1024 / 1024).toFixed(2)} MiB`);
  if (oversized.length) throw new Error(`Mission variants exceed 120 KiB:\n${oversized.join("\n")}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
