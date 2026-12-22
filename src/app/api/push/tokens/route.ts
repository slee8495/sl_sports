import { NextResponse } from "next/server";
import { isLoop, readTokens, writeTokens } from "@/lib/briefs";

export const dynamic = "force-dynamic";

// 맥 루프가 푸시를 쏘기 전에 읽는다.
export async function GET(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tokens = await readTokens();
  if (tokens === null) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ tokens });
}

// APNs 가 410(Unregistered)을 준 토큰을 맥이 지운다.
export async function DELETE(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { token } = await req.json().catch(() => ({ token: "" }));
  const tokens = await readTokens();
  if (tokens === null) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const kept = tokens.filter((t) => t.token !== token);
  await writeTokens(kept);
  return NextResponse.json({ ok: true, count: kept.length });
}
