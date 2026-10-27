import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
export async function POST() {
  const {
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: secret,
  } = process.env;
  if (!cloudName || !apiKey || !secret)
    return NextResponse.json(
      { error: "Cloudinary is not configured" },
      { status: 503 },
    );
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1")
    .update(`folder=the-factory&timestamp=${timestamp}${secret}`)
    .digest("hex");
  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder: "the-factory",
  });
}
