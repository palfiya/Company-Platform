import { NextResponse } from "next/server";
import { refreshPublicFeeds } from "@/lib/feeds";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await refreshPublicFeeds();
  return NextResponse.json(result, { status: result.configured > 0 && result.results.every(source => source.ok) ? 200 : 207 });
}
