import { NextResponse } from "next/server";
import { isApp, isLoop, unreadCount } from "@/lib/briefs";

// 아이폰 앱(아이콘 숫자)과 맥 루프(푸시의 badge)가 묻는다. 못 읽었으면 503 — 숫자를 0 으로 지우지 않게.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isApp(req) && !isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const unread = await unreadCount();
  if (unread === null) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ unread });
}
