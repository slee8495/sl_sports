import { NextResponse, type NextRequest } from "next/server";
import { readBriefs } from "@/lib/briefs";
import { briefSubject, publicChat, readChat, sendChat, syncChat, teamSubject, validId } from "@/lib/briefChat";
import { findTeam } from "@/lib/sources/teams";
import { PIN_COOKIE, pinToken } from "@/lib/pinCookie";

// 글 아래 채팅과 팀 화면 채팅(id "team-<slug>"). /api 는 PIN 잠금(proxy) 밖이라 여기서 PIN 쿠키를 직접 본다 — 이 대화는 맥의 Claude 를 깨운다.
export const dynamic = "force-dynamic";

async function signedIn(req: NextRequest) {
  const pin = process.env.APP_PIN;
  if (!pin) return true;
  return req.cookies.get(PIN_COOKIE)?.value === (await pinToken(pin));
}

export async function GET(req: NextRequest) {
  if (!(await signedIn(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!validId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const chat = await readChat(id);
  if (!chat) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json(publicChat(await syncChat(chat)));
}

export async function POST(req: NextRequest) {
  if (!(await signedIn(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, text } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !validId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const input = typeof text === "string" ? text.trim().slice(0, 4000) : "";
  if (!input) return NextResponse.json({ error: "empty" }, { status: 400 });
  const chat = await readChat(id);
  if (!chat) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const briefs = (await readBriefs()) ?? [];
  // 팀 대화("team-<slug>")인지 글 대화인지
  const team = id.startsWith("team-") ? findTeam(id.slice(5)) : null;
  const brief = team ? null : briefs.find((b) => b.id === id);
  if (!team && !brief) return NextResponse.json({ error: "no such brief or team" }, { status: 404 });
  const subject = team
    ? teamSubject(chat, team, briefs.filter((b) => b.team === team.slug))
    : briefSubject(chat, brief!);
  try {
    return NextResponse.json(publicChat(await sendChat(chat, subject, input)));
  } catch (e) {
    console.error("[chat] send", e);
    return NextResponse.json({ error: "맥에 못 보냈어요. 잠시 뒤 다시 보내 주세요." }, { status: 502 });
  }
}
