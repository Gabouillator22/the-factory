import { NextResponse } from "next/server";
import { evaluateStoryMissions, getStoryProgress } from "../../../../lib/lifesium/story";

export const dynamic = "force-dynamic";
export async function GET() { await evaluateStoryMissions(); return NextResponse.json(await getStoryProgress()); }
