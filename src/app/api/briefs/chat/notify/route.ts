import { NextResponse } from "next/server";
import { addReply, isLoop, readBriefs, unread } from "@/lib/briefs";
import { readChat, syncChat, validId } from "@/lib/briefChat";
import { findTeam } from "@/lib/sources/teams";

/*
  맥의 컨트롤 타워(remote.py)가 글 아래 채팅의 답을 끝냈을 때 부른다 — 그 글에 "새 답" 표시를 하고,
  타워의 답을 대화에 옮겨 둔다. 그다음 맥이 SL Sports 앱으로 푸시를 쏘고(아이콘 숫자 = 돌려주는 unread),
  타워 앱으로는 안 보낸다.
*/
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== "string" || !validId(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const team = id.startsWith("team-") ? findTeam(id.slice(5)) : null;
  const brief = team ? null : (await readBriefs())?.find((b) => b.id === id);
  if (!team && !brief) return NextResponse.json({ error: "no such brief or team" }, { status: 404 });
  await addReply(id);
  // 답을 대화에 옮겨 둔다. 타워 쪽 기록이 아직 안 올라왔으면 화면이 열릴 때 다시 가져온다.
  const chat = await readChat(id).catch(() => null);
  if (chat) await syncChat(chat).catch(() => null);
  const u = await unread();
  // 푸시를 누르면 열릴 곳과 푸시 첫 줄 — 맥(remote.py)이 그대로 쓴다.
  return NextResponse.json({
    ok: true,
    unread: u?.total ?? null,
    headline: team ? `${team.name} 대화` : brief!.headline,
    path: team ? `/team/${team.slug}#chat` : `/briefs/${encodeURIComponent(id)}`,
  });
}
