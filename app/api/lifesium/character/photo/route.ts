import { NextResponse } from "next/server";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { getPrisma } from "../../../../../lib/prisma";

export const dynamic = "force-dynamic";
const dir = path.join(os.homedir(), ".local", "share", "lifesium");
const filePath = path.join(dir, "self-photo");
const typePath = path.join(dir, "self-photo.type");
const generatedPath = path.join(dir, "self-generated.jpg");

export async function GET() {
  try {
    const generated = await readFile(generatedPath).catch(() => null);
    const [bytes, type] = generated ? [generated, "image/jpeg"] as const : await Promise.all([readFile(filePath), readFile(typePath, "utf8")]);
    return new NextResponse(new Uint8Array(bytes), { headers: { "content-type": type, "cache-control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "Photo not found" }, { status: 404 }); }
}

export async function POST(request: Request) {
  const form = await request.formData();
  const photo = form.get("photo");
  if (!(photo instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 8_000_000) {
    return NextResponse.json({ error: "Choose a JPG, PNG or WebP image under 8 MB." }, { status: 400 });
  }
  await mkdir(dir, { recursive: true });
  await Promise.all([writeFile(filePath, new Uint8Array(await photo.arrayBuffer())), writeFile(typePath, photo.type), import("node:fs/promises").then((fs) => fs.unlink(generatedPath).catch(() => {}))]);
  await getPrisma().lifeCharacter.upsert({ where: { id: "main" }, create: { id: "main", codename: "Gabriel", rankTitle: "Rookie", portraitUrl: "/api/lifesium/character/photo" }, update: { portraitUrl: "/api/lifesium/character/photo" } });
  return NextResponse.json({ ok: true, portraitUrl: "/api/lifesium/character/photo" });
}
