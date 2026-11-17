// End to end with the real database and the real vision agent: multipart upload, private storage, analysis, image served back, cleanup.
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
dotenv.config({ path: ".env.local", quiet: true });

async function main() {
  const file = process.argv[2];
  const { POST } = await import("../app/api/lifesium/captures/route");
  const { GET } = await import("../app/api/lifesium/captures/[id]/image/route");
  const { getPrisma } = await import("../lib/prisma");
  const form = new FormData();
  form.append("file", new Blob([readFileSync(file)], { type: "image/jpeg" }), "test.jpg");
  form.append("kind", "desk"); form.append("phase", "proof");
  const started = Date.now();
  const response = await POST(new Request("http://localhost/t", { method: "POST", body: form }));
  const body: any = await response.json();
  console.log(response.status === 201 ? "PASS" : "FAIL", "capture created, status", response.status, `${Date.now() - started}ms`);
  console.log("  kind:", body.kind, "| confidence:", body.confidence, "| flags:", JSON.stringify(body.analysis?.flags), "| error:", body.analysis?.error || "none");
  const stored = body.id ? await getPrisma().lifeCaptureImage.findUnique({ where: { captureId: body.id } }) : null;
  console.log(stored && stored.bytes.length > 1000 ? "PASS" : "FAIL", "photo stored privately in the database,", stored ? `${stored.bytes.length} bytes` : "missing");
  const served = body.id ? await GET(new Request("http://localhost/i"), { params: { id: body.id } }) : null;
  console.log(served?.status === 200 && served.headers.get("content-type") === "image/jpeg" ? "PASS" : "FAIL", "photo served back by the private route");
  if (body.id) await getPrisma().lifeCapture.delete({ where: { id: body.id } });
  const left = body.id ? await getPrisma().lifeCaptureImage.count({ where: { captureId: body.id } }) : 0;
  console.log(left === 0 ? "PASS" : "FAIL", "cleanup: capture and its photo removed (cascade)");
  process.exit(0);
}
main().catch((e) => { console.error("ERROR", String(e?.message || e).slice(0, 1800)); process.exit(2); });
