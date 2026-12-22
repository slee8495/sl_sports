import { NextResponse } from "next/server";
import { isApp, readTokens, writeTokens } from "@/lib/briefs";

// 아이폰 앱이 켜질 때마다 자기 APNs 토큰을 올린다(재설치·OS 업데이트로 바뀐다).
export async function POST(req: Request) {
  if (!isApp(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { token, env } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || !/^[0-9a-f]{32,200}$/i.test(token)) {
    return NextResponse.json({ error: "bad token" }, { status: 400 });
  }
  const tokens = await readTokens();
  if (tokens === null) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const now = new Date().toISOString();
  const old = tokens.find((t) => t.token === token);
  if (old && old.env === env && Date.now() - new Date(old.seen).getTime() < 864e5) {
    return NextResponse.json({ ok: true });
  }
  const kept = tokens.filter((t) => t.token !== token);
  kept.push({ token, env: env === "sandbox" ? "sandbox" : "prod", added: old?.added ?? now, seen: now });
  await writeTokens(kept.slice(-20));
  return NextResponse.json({ ok: true });
}
