import { NextResponse } from "next/server";
import { generateDailyBrief } from "../../../../lib/daily-brief";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return NextResponse.json(await generateDailyBrief());
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Brief generation failed",
      },
      { status: 500 },
    );
  }
}
