import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { analyzeCapture, CAPTURE_KINDS, toDataUrl, validateImage } from "../../../../lib/lifesium/vision";
import { resolveCaptureCategory } from "../../../../lib/lifesium/capture-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const recent: number[] = [];

export async function GET() { return NextResponse.json(await getPrisma().lifeCapture.findMany({ orderBy: { takenAt: "desc" }, take: 100 })); }

/** The user owns the category. Vision may score evidence and propose only compatible targets. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof Blob)) return NextResponse.json({ error: "Send the photo as a file." }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "image/jpeg";
  const check = validateImage(bytes, mime);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const num = (key: string) => { const raw = form.get(key); return raw == null || raw === "" ? null : Number(raw); };
  const lat = num("lat"), lng = num("lng");
  if ((lat !== null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) || (lng !== null && (!Number.isFinite(lng) || Math.abs(lng) > 180))) return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  const now = Date.now();
  while (recent.length && now - recent[0] > 3_600_000) recent.shift();
  if (recent.length >= 40) return NextResponse.json({ error: "Too many captures this hour. Try again later." }, { status: 429 });
  recent.push(now);
  const text = (key: string) => { const raw = form.get(key); return typeof raw === "string" && raw ? raw : null; };
  const missionId = text("missionId"), habitId = text("habitId");
  const resolved = resolveCaptureCategory(text("category"));
  const { category, categoryChosen } = resolved;
  const rewardsAllowed = resolved.rewardsAllowed || Boolean(missionId || habitId);
  const kindField = text("kind");
  const hintKind = kindField && (CAPTURE_KINDS as readonly string[]).includes(kindField) ? kindField : undefined;
  const phase = text("phase") === "start" ? "start" : "proof";
  const prisma = getPrisma();
  const id = crypto.randomUUID(), takenAt = new Date();
  await prisma.$transaction([
    prisma.lifeCapture.create({ data: { id, imageUrl: `/api/lifesium/captures/${id}/image`, takenAt, kind: category, analysis: { phase, missionId, habitId, category, categoryChosen }, confidence: 0, lat, lng } }),
    prisma.lifeCaptureImage.create({ data: { captureId: id, mime, bytes } }),
  ]);
  const result = await analyzeCapture({ imageUrl: toDataUrl(bytes, mime), takenAt, hintKind, category: categoryChosen || missionId || habitId ? (categoryChosen ? category : undefined) : "Other", phase, missionId, habitId });
  const updated = await prisma.lifeCapture.update({ where: { id }, data: { kind: category, confidence: result.confidence, analysis: { ...result, ai_category: result.kind, category, categoryChosen, rewardsAllowed, phase, missionId, habitId } as any } });
  return NextResponse.json(updated, { status: 201 });
}
