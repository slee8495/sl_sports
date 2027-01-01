import { get, put } from "@vercel/blob";
import type { Brief } from "./briefs";
import type { Team } from "./sources/teams";

/**
 * 프리뷰·복기 한 편 아래의 채팅 — SL Claude 와 같은 길로 돈다(2026-12-21 사용자: "SL claude 처럼").
 *
 *   이 앱 → 컨트롤 타워 sl-tower /api/remote (order_add · order_send, 타워 앱 키)
 *        → 맥 remote.py 가 claude_general 레포에서 Claude Code 세션을 돌리고 답을 inventory.orders 로 올림
 *        → 이 서버가 글의 대화(Blob `chats/<글 id>.json`)에 옮겨 담음(화면이 몇 초마다 확인)
 *
 * 모델 비용은 맥의 Claude 구독이다. 타워의 사용량 게이트·한 번에 하나 규칙을 그대로 따른다.
 * 글 하나 = 대화 하나 = 세션 하나. 첫 메시지에 글 전체(불렛·점수·출처)를 실어 보낸다.
 */

const TOWER = process.env.TOWER_URL ?? "https://sl-tower.vercel.app";
const REPO = "claude_general";
const LIVE = new Set(["queued", "running", "need_you"]);
const PENDING_GIVE_UP_MS = 20 * 60 * 1000;

export type ChatMessage = { role: "user" | "claude"; text: string; ts: number };
export type Chat = {
  id: string;
  messages: ChatMessage[];
  session?: string;
  orderId?: string;
  pendingSince?: number;
  syncedTs?: number;
  status?: string;
  progress?: string | null;
};
type TowerOrder = {
  id: string;
  repo: string;
  text: string;
  status: string;
  created: number;
  sid?: string | null;
  progress?: string | null;
  messages?: { role: "user" | "claude"; text: string; ts: number }[];
};

const path = (id: string) => `chats/${id}.json`;
export const validId = (id: string) => /^[A-Za-z0-9._-]{3,200}$/.test(id);

export async function readChat(id: string): Promise<Chat | null> {
  try {
    const r = await get(path(id), { access: "private", useCache: false });
    if (!r) return { id, messages: [] };
    if (r.statusCode !== 200 || !r.stream) return null;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) {
    if (e instanceof Error && e.name === "BlobNotFoundError") return { id, messages: [] };
    console.error("[chat] read", e);
    return null;
  }
}

async function writeChat(chat: Chat) {
  await put(path(chat.id), JSON.stringify(chat), {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
  });
}

function towerHeaders() {
  const key = process.env.TOWER_APP_KEY;
  if (!key) throw new Error("TOWER_APP_KEY missing");
  return { "x-app-key": key, "content-type": "application/json" };
}

async function towerOrders(): Promise<TowerOrder[] | null> {
  try {
    const r = await fetch(`${TOWER}/api/remote`, {
      headers: towerHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    return (await r.json())?.remote?.inventory?.orders ?? [];
  } catch {
    return null;
  }
}

async function towerCommand(kind: "order_add" | "order_send", args: Record<string, unknown>) {
  const r = await fetch(`${TOWER}/api/remote`, {
    method: "POST",
    headers: towerHeaders(),
    body: JSON.stringify({ kind, args }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`tower ${kind} ${r.status}`);
}

/** 타워 지시를 찾는 표식. order_add 가 id 를 안 돌려줘서 첫 줄의 이 글자로 짝을 찾는다. */
const marker = (chat: Chat) => `#sls-${chat.id}]`;

/** 대화의 주제 — 첫 메시지 머리말과, 세션이 없을 때 실어 보내는 바탕. */
export type Subject = { header: string; background: string };

const RULES = `사용자는 폰으로 읽습니다 — 한국어로 짧게 답하세요. 필요하면 웹 검색으로 확인하고, 모르는 것은 지어내지 마세요.
코드·파일은 고치지 마세요. 끝에 [[DONE]] 같은 표식은 붙이지 마세요.`;

/** 프리뷰·복기 글 아래 대화. */
export function briefSubject(chat: Chat, brief: Brief): Subject {
  if (brief.kind === "digest") {
    return {
      header: `[SL Sports 리그 요약 대화 · ${marker(chat)}
(SL Sports 앱의 하루치 리그 요약 글 아래 채팅창에서 온 메시지입니다. 이 리그들의 경기·순위·선수에 대해 대화합니다.
${RULES})`,
      background: `[이 글] ${brief.gameId} 리그 요약
제목: ${brief.headline}
${brief.bullets.map((b) => `- ${b}`).join("\n")}
${(brief.sections ?? [])
  .map(
    (s) =>
      `## ${s.name}\n${s.bullets.map((b) => `- ${b}`).join("\n")}\n스코어: ${(s.scores ?? [])
        .map((g) => `${g.away} ${g.awayScore ?? "-"} @ ${g.home} ${g.homeScore ?? "-"} (${g.detail})`)
        .join(" / ")}`,
  )
  .join("\n")}
[여기까지]`,
    };
  }
  const kind = brief.kind === "preview" ? "프리뷰" : "복기";
  const score = brief.score ? `\n점수: ${brief.score.ours}-${brief.score.theirs} ${brief.score.result ?? ""}` : "";
  return {
    header: `[SL Sports ${kind} 대화 · ${marker(chat)}
(SL Sports 앱의 경기 ${kind} 글 아래 채팅창에서 온 메시지입니다. 이 글과 이 경기·팀·선수에 대해 대화합니다.
${RULES})`,
    background: `[이 글]
팀: ${brief.team} ${brief.isHome === false ? "@" : "vs"} ${brief.opponent} · 경기 시각(UTC) ${brief.startsAt ?? "?"}${score}
제목: ${brief.headline}
${brief.bullets.map((b) => `- ${b}`).join("\n")}
출처: ${brief.sources.map((s) => s.url).join(" ")}
[여기까지]`,
  };
}

/** 팀 화면 아래 대화(2026-12-22 사용자: "팀별로도 대화할 수 있는 공간"). 그 팀의 최근 글 제목을 바탕으로 싣는다. */
export function teamSubject(chat: Chat, team: Team, recent: Brief[]): Subject {
  return {
    header: `[SL Sports 팀 대화 · ${marker(chat)}
(SL Sports 앱의 ${team.name} 팀 화면 채팅창에서 온 메시지입니다. 이 팀(선수·감독·경기·순위·이적·부상)에 대해 골수팬과 대화합니다.
${RULES})`,
    background: `[이 팀]
${team.name} · ${team.league}
최근 프리뷰·복기 제목:
${recent.slice(0, 8).map((b) => `- ${b.kind === "preview" ? "프리뷰" : "복기"} vs ${b.opponent} (${b.startsAt?.slice(0, 10) ?? "?"}): ${b.headline}`).join("\n") || "- (없음)"}
[여기까지]`,
  };
}

/** 팀 대화의 id. 글 id 와 안 겹치게 앞에 "team-" 을 붙인다. */
export const teamChatId = (slug: string) => `team-${slug}`;

function context(chat: Chat) {
  const recent = chat.messages.slice(-13, -1);
  if (!recent.length) return "";
  const lines = recent.map((m) => `${m.role === "user" ? "나" : "Claude"}: ${m.text.slice(0, 800)}`);
  return `\n\n[이 대화의 지난 이야기 — 이어서 답해 주세요]\n${lines.join("\n")}\n[여기까지]`;
}

/** 타워 상태를 대화에 옮긴다. 바뀌었으면 true. */
function applyOrders(chat: Chat, orders: TowerOrder[] | null): boolean {
  if (!orders) return false;
  const before = JSON.stringify(chat);
  let o = chat.orderId ? orders.find((x) => x.id === chat.orderId) : undefined;
  if (!o && chat.pendingSince) {
    o = orders
      .filter((x) => x.text.includes(marker(chat)) && x.created * 1000 >= chat.pendingSince! - 120_000)
      .sort((a, b) => b.created - a.created)[0];
    if (o) {
      chat.orderId = o.id;
      chat.pendingSince = undefined;
    } else if (Date.now() - chat.pendingSince > PENDING_GIVE_UP_MS) {
      chat.pendingSince = undefined;
      chat.status = "failed";
      chat.progress = null;
      chat.messages.push({ role: "claude", text: "⚠️ 맥이 이 메시지를 받지 못했어요(맥이 꺼져 있거나 타워가 멈춤). 다시 보내 주세요.", ts: Date.now() });
    }
  }
  if (o) {
    if (o.sid) chat.session = o.sid;
    chat.status = o.status;
    chat.progress = o.status === "running" ? (o.progress ?? null) : null;
    const fresh = (o.messages ?? []).filter((m) => m.role === "claude" && m.ts > (chat.syncedTs ?? 0));
    for (const m of fresh) chat.messages.push({ role: "claude", text: m.text.replace(/\n*\[\[(DONE|NEED_YOU)\]\]\s*$/, ""), ts: Date.now() });
    if (fresh.length) chat.syncedTs = Math.max(...fresh.map((m) => m.ts));
  } else if (chat.orderId) {
    // 타워가 끝난 지시를 정리했다 — 다음에 보낼 때 세션으로 새로 만든다
    chat.orderId = undefined;
    if (chat.status && LIVE.has(chat.status)) chat.status = "done";
    chat.progress = null;
  }
  return JSON.stringify(chat) !== before;
}

/** 기다리는 답이 있으면 타워에서 가져온다. */
export async function syncChat(chat: Chat): Promise<Chat> {
  const waiting = chat.pendingSince || (chat.status && LIVE.has(chat.status)) || chat.orderId;
  if (!waiting) return chat;
  if (applyOrders(chat, await towerOrders())) await writeChat(chat);
  return chat;
}

export async function sendChat(chat: Chat, subject: Subject, input: string): Promise<Chat> {
  const orders = await towerOrders();
  applyOrders(chat, orders);
  const now = Date.now();
  chat.messages.push({ role: "user", text: input, ts: now });
  const o = chat.orderId ? orders?.find((x) => x.id === chat.orderId) : undefined;
  if (o) {
    await towerCommand("order_send", { id: o.id, text: input });
  } else {
    const body = `${subject.header}\n\n${chat.session ? "" : `${subject.background}${context(chat)}\n\n`}${input}`;
    await towerCommand("order_add", { repo: REPO, text: body, ...(chat.session ? { session: chat.session } : {}) });
    chat.orderId = undefined;
    chat.pendingSince = now;
  }
  chat.status = "queued";
  chat.progress = null;
  await writeChat(chat);
  return chat;
}

/** 화면에 내보낼 모양 — 타워 내부 값은 뺀다. */
export const publicChat = (c: Chat) => ({
  messages: c.messages,
  waiting: !!c.pendingSince || (!!c.status && LIVE.has(c.status)),
  status: c.status ?? null,
  progress: c.progress ?? null,
});
export type PublicChat = ReturnType<typeof publicChat>;
