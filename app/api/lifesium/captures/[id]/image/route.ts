import { getPrisma } from "../../../../../../lib/prisma";

export const dynamic = "force-dynamic";
/** Photos are private: served only to a signed-in session (the middleware enforces it), never from a public URL. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const image = await getPrisma().lifeCaptureImage.findUnique({ where: { captureId: params.id } });
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(image.bytes), { headers: { "content-type": image.mime, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
