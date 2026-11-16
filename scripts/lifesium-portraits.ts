import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { generate, downloadTo } from "../lib/higgsfield/cli";

const { connect } = require("../migration/_db.js") as { connect: () => Promise<{ query: (sql: string, values?: unknown[]) => Promise<{ rows: any[] }>; end: () => Promise<void> }> };
const exec = promisify(execFile);
const root = process.cwd();
const bibleDir = path.join(root, "prompts/lifesium/cast");
const publicDir = path.join(root, "public/lifesium/cast");
const limit = Number(process.argv.find((arg) => arg.startsWith("--limit="))?.split("=")[1] || 100);
const dryRun = process.argv.includes("--dry-run");
const features = ["short dark curls and a structured jacket", "long black hair and a linen shirt", "silver cropped hair and a charcoal coat", "auburn waves and a leather jacket", "close shaved hair and a tailored shirt", "braided hair and a simple dark jacket", "wavy brown hair and a field jacket", "dark short hair and a sun-faded shirt"];

function bibleFor(c: any) {
  const feature = features[createHash("sha256").update(c.key).digest()[0] % features.length];
  const tone = c.circle === "rival" ? "Darker mood, controlled tension, a shadow across half the face." : "Quiet confidence, approachable but focused.";
  const phrases = [
    `Start with one concrete action in ${c.domain}.`, "Show the evidence.", "The next step is visible.",
    "Finish the important part first.", "Keep the signal clear.", "Make the work count today.",
    "Choose the useful move.", "Protect your momentum.", "One honest result beats ten plans.", "Return with proof.",
  ];
  return `# ${c.title}\n\nVoice: ${c.voice}\nDomain: ${c.domain}\nFrameworks: specific action, visible proof, feedback, recovery.\nVisual identity: ${feature} ${tone}\n\nTen signature phrases:\n${phrases.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n`;
}

async function upload(local: string, key: string) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME, apiKey = process.env.CLOUDINARY_API_KEY, secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) return `/lifesium/cast/${key}.jpg`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = "the-factory/lifesium";
  const publicId = `cast-${key}`;
  const signature = createHash("sha1").update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${secret}`).digest("hex");
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(await fs.readFile(local))], { type: "image/jpeg" }), `${key}.jpg`);
  for (const [name, value] of Object.entries({ folder, public_id: publicId, timestamp, api_key: apiKey, signature })) form.set(name, value);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form });
  const result = await response.json();
  if (!response.ok || !result.secure_url) throw new Error(`Cloudinary upload failed for ${key}: ${response.status}`);
  return result.secure_url as string;
}

async function main() {
const basePrompt = await fs.readFile(path.join(root, "prompts/lifesium/cast-portrait.md"), "utf8");
await fs.mkdir(bibleDir, { recursive: true });
await fs.mkdir(publicDir, { recursive: true });
const db = await connect();
let generated = 0, reused = 0;
try {
  const { rows } = await db.query("SELECT key,title,circle,domain,voice,portrait_url FROM life_cast WHERE active = true ORDER BY circle,key");
  for (const c of rows) {
    const biblePath = path.join(bibleDir, `${c.key}.md`);
    try { await fs.access(biblePath); } catch { await fs.writeFile(biblePath, bibleFor(c)); }
    if (c.portrait_url) { reused++; continue; }
    const target = path.join(publicDir, `${c.key}.jpg`);
    try { await fs.access(target); await db.query("UPDATE life_cast SET portrait_url = $1 WHERE key = $2", [`/lifesium/cast/${c.key}.jpg`, c.key]); reused++; continue; } catch {}
    if (generated >= limit) continue;
    if (dryRun) { console.log(`Would generate ${c.key}`); generated++; continue; }
    const bible = await fs.readFile(biblePath, "utf8");
    const visual = bible.match(/^Visual identity: (.+)$/m)?.[1] || "An original fictional adult.";
    const prompt = `${basePrompt}\nRole: ${c.title}. Domain: ${c.domain}. ${visual}`;
    const result = await generate({ jobSetType: "nano_banana_flash", prompt, params: { aspect_ratio: "3:4", resolution: "1k" } });
    if (!result.ok || !result.urls[0]) { console.error(`Portrait failed for ${c.key}: ${result.error || "no image"}`); continue; }
    const source = await downloadTo(result.urls[0], publicDir, `${c.key}-source`);
    try { await exec("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", "-Z", "1024", source, "--out", target]); } finally { await fs.unlink(source).catch(() => {}); }
    const url = await upload(target, c.key);
    await db.query("UPDATE life_cast SET portrait_url = $1 WHERE key = $2", [url, c.key]);
    generated++;
    console.log(`Portrait ready: ${c.key}`);
  }
  console.log(`Portraits complete: ${generated} generated, ${reused} reused, ${rows.length} cast records`);
} finally { await db.end(); }

}
main().catch((error) => { console.error(error); process.exitCode = 1; });
