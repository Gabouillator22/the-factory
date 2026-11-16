import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { generate, downloadTo } from "../lib/higgsfield/cli";

const { connect } = require("../migration/_db.js") as { connect: () => Promise<{ query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }>; end: () => Promise<void> }> };
const exec = promisify(execFile);
const ranks = ["rookie", "hustler", "operator", "fixer", "boss", "kingpin", "legend"];
const place = ["a quiet street corner", "a neon-lit avenue", "a rooftop overlooking the city", "a sleek harbor safehouse", "a high-rise terrace", "a private skyline penthouse", "the city seen from a panoramic observatory"];
const root = process.cwd();
const outDir = path.join(root, "public/lifesium/ranks");

async function jpeg(source: string, target: string, width: number) {
  try { await exec("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", "-Z", String(width), source, "--out", target]); }
  finally { await fs.unlink(source).catch(() => {}); }
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  const db = await connect();
  let generated = 0;
  try {
    let { rows } = await db.query("SELECT meta, portrait_url FROM life_character WHERE id = 'main'");
    if (!rows.length) { await db.query("INSERT INTO life_character (id,codename,rank_title) VALUES ('main','Gabriel','Rookie') ON CONFLICT DO NOTHING"); rows = [{ meta: {}, portrait_url: null }]; }
    const meta = typeof rows[0].meta === "object" && rows[0].meta ? rows[0].meta : {};
    const splashUrls = { ...(meta.splashUrls || {}) };
    for (let index = 0; index < ranks.length; index++) {
      const rank = ranks[index];
      const target = path.join(outDir, `${rank}.jpg`);
      try { await fs.access(target); splashUrls[rank] = `/lifesium/ranks/${rank}.jpg`; continue; } catch {}
      if (splashUrls[rank]?.startsWith("https://")) continue;
      const prompt = `Cinematic wide establishing shot for a fictional life game: ${place[index]} in a tropical coastal city at dusk. Deep blacks in architecture, violet to pink to orange sunset reflected in glass and wet pavement, distant palm trees, subtle haze, premium painterly realism, 16:9 composition with negative space for interface overlays. No people, no text, no logos, no franchise references.`;
      const result = await generate({ jobSetType: "gpt_image_2", prompt, params: { aspect_ratio: "16:9", resolution: "1k" } });
      if (!result.ok || !result.urls[0]) { console.error(`Splash failed for ${rank}: ${result.error || "no image"}`); continue; }
      const source = await downloadTo(result.urls[0], outDir, `${rank}-source`);
      await jpeg(source, target, 1600);
      splashUrls[rank] = `/lifesium/ranks/${rank}.jpg`;
      await db.query("UPDATE life_character SET meta = $1::jsonb WHERE id = 'main'", [JSON.stringify({ ...meta, splashUrls })]);
      generated++;
      console.log(`Rank splash ready: ${rank}`);
    }
    const photoPath = process.env.LIFESIUM_SELF_PHOTO;
    if (photoPath && !meta.selfPortraitGenerated) {
      await fs.access(photoPath);
      const prompt = "Transform the provided adult person's face into an identity-faithful, painterly realistic three-quarter bust portrait. Gaze slightly off camera. Tropical dusk city background with purple, pink and orange sunset, warm rim light, dark tailored clothing. No text, no logos, vertical 3:4. Keep the same face and age as the input photo.";
      const result = await generate({ jobSetType: "nano_banana_flash", prompt, imagePaths: [photoPath], params: { aspect_ratio: "3:4", resolution: "1k" } });
      if (result.ok && result.urls[0]) {
        const privateDir = path.join(os.homedir(), ".local/share/lifesium");
        await fs.mkdir(privateDir, { recursive: true });
        const source = await downloadTo(result.urls[0], privateDir, "self-generated-source");
        await jpeg(source, path.join(privateDir, "self-generated.jpg"), 1024);
        await db.query("UPDATE life_character SET portrait_url = $1, meta = $2::jsonb WHERE id = 'main'", ["/api/lifesium/character/photo", JSON.stringify({ ...meta, splashUrls, selfPortraitGenerated: true })]);
        console.log("Self portrait ready");
      } else console.error(`Self portrait failed: ${result.error || "no image"}`);
    }
    console.log(`Rank art complete: ${generated} generated, ${ranks.length - generated} reused`);
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
