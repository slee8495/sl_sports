import { del, get, put } from "@vercel/blob";
import { z } from "zod";
import { TEAMS } from "./sources/teams";

/**
 * 경기 프리뷰·복기 — 종 모양 아래 쌓이는 불렛포인트.
 *
 * **쓰는 쪽은 맥이다.** 하루 한 번 도는 루프(`loop/`)가 어떤 경기가 있는지 이 앱에 묻고
 * (`/api/briefs/plan`), Claude 구독(`claude -p`)으로 경기마다 불렛을 적은 뒤 여기로 올린다
 * (`POST /api/briefs`). 앱 서버는 모델을 안 부른다 — 받은 것을 Blob 파일 하나에 적고 읽을 뿐이다.
 *
 * **점수·상대·시각은 모델이 아니라 출처(ESPN·네이버)의 값이다.** 계획표에 실어 보낸 그 값을
 * 루프가 그대로 되돌려 붙인다. 모델이 쓰는 것은 제목 한 줄과 불렛과 출처 링크뿐이다.
 *
 * DB 가 아니다. Blob 에 JSON 파일 셋(`briefs/items.json`, `briefs/read.json`, `push/tokens.json`).
 */

export const BriefSchema = z.object({
  /** `${team}-${gameId}-${kind}` — 같은 경기의 같은 종류는 하나뿐이다. */
  id: z.string().min(3).max(200),
  /** digest = 하루 한 번 리그 요약(team 은 "leagues", gameId 는 태평양 날짜, 본문은 `sections`). */
  kind: z.enum(["preview", "recap", "digest"]),
  /** teams.ts 의 slug. */
  team: z.string().min(1).max(60),
  gameId: z.string().min(1).max(80),
  opponent: z.string().max(120),
  isHome: z.boolean().nullable(),
  startsAt: z.string().nullable(),
  /** 복기에만. 출처가 준 점수다. */
  score: z
    .object({ ours: z.number(), theirs: z.number(), result: z.string().nullable() })
    .nullable(),
  headline: z.string().min(1).max(200),
  bullets: z.array(z.string().min(1).max(600)).min(1).max(14),
  sources: z.array(z.object({ title: z.string().max(200), url: z.string().url() })).max(12),
  /**
   * 리그 요약에만 — 리그마다 불렛과 그날 스코어. 스코어는 모델이 아니라 ESPN 스코어보드 값이다
   * (루프가 계획표의 값을 그대로 붙인다).
   */
  sections: z
    .array(
      z.object({
        league: z.string().min(1).max(60),
        name: z.string().min(1).max(60),
        bullets: z.array(z.string().min(1).max(600)).max(12),
        scores: z
          .array(
            z.object({
              /** ESPN 경기 id — 다음 날 요약이 "어제 이미 실은 경기" 를 가를 때 쓴다. 12-31 요약에는 없다. */
              id: z.string().max(40).optional(),
              away: z.string().max(80),
              home: z.string().max(80),
              awayScore: z.number().nullable(),
              homeScore: z.number().nullable(),
              state: z.enum(["pre", "in", "post"]),
              detail: z.string().max(80),
            }),
          )
          .max(40)
          .nullable(),
      }),
    )
    .max(10)
    .optional(),
  createdAt: z.string(),
});

/** 리그 요약 글의 gameId/id 앞머리. */
export const DIGEST_TEAM = "leagues";

export type Brief = z.infer<typeof BriefSchema>;

const ITEMS = "briefs/items.json";
const READ = "briefs/read.json";
const TOKENS = "push/tokens.json";
const REPLIES = "briefs/replies.json";
/** 이보다 오래된 브리핑은 지운다. 지난 경기의 프리뷰를 한 달 넘게 들고 있을 이유가 없다. */
const KEEP_DAYS = 30;

/**
 * Blob 의 JSON 하나를 읽는다.
 *
 * **없는 파일은 빈 값이고(처음), 읽다 실패한 것은 null 이다.** 둘을 섞으면 Blob 이 잠깐 흔들린
 * 순간에 "알림 없음" 이 뜨고, 더 나쁘게는 그 빈 값 위에 새로 써서 쌓인 것을 날린다.
 */
async function readJson<T>(path: string, empty: T): Promise<T | null> {
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (!r) return empty;
    if (r.statusCode !== 200 || !r.stream) return null;
    return JSON.parse(await new Response(r.stream).text()) as T;
  } catch (e) {
    if (e instanceof Error && e.name === "BlobNotFoundError") return empty;
    console.error(`[briefs] read ${path}`, e);
    return null;
  }
}

async function writeJson(path: string, body: unknown) {
  await put(path, JSON.stringify(body), {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
  });
}

/** 최근 것부터. 못 읽었으면 null. */
export async function readBriefs(): Promise<Brief[] | null> {
  const body = await readJson<{ briefs: Brief[] }>(ITEMS, { briefs: [] });
  if (!body) return null;
  // 한 달 지난 것은 화면에도 안 낸다(파일에서는 다음에 쓸 때 지워진다).
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  return (body.briefs ?? [])
    .filter((b) => b.createdAt >= cutoff)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function readReadIds(): Promise<Set<string> | null> {
  const body = await readJson<{ read: string[] }>(READ, { read: [] });
  return body ? new Set(body.read ?? []) : null;
}

/** 새 브리핑을 더한다. 같은 id 가 있으면 갈아 끼우고, 오래된 것은 버린다. */
export async function addBriefs(incoming: Brief[]): Promise<number> {
  const raw = await readJson<{ briefs: Brief[] }>(ITEMS, { briefs: [] });
  const current = await readBriefs();
  if (raw === null || current === null) throw new Error("could not read existing briefs");
  const byId = new Map(current.map((b) => [b.id, b]));
  for (const b of incoming) byId.set(b.id, b);
  const briefs = [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  await writeJson(ITEMS, { briefs });
  // 한 달 지나 버린 글의 대화도 같이 버린다(2026-12-21 사용자: "최근 1달치만 … 지난건 버려").
  const dropped = (raw.briefs ?? []).filter((b) => !byId.has(b.id)).map((b) => `chats/${b.id}.json`);
  if (dropped.length) await del(dropped).catch((e) => console.error("[briefs] drop chats", e));
  return briefs.length;
}

/**
 * 글 아래 채팅에 Claude 답이 왔는데 아직 안 본 글들(2026-12-21 사용자: "sl sports 아이콘에 숫자도 떠야 하고.
 * 앱에 들어가면 이 숫자가 왜 떴는지도 알아야"). 맥의 타워가 답을 끝내면 `/api/briefs/chat/notify` 로 여기 더하고,
 * 그 글을 열면 지운다.
 */
export async function readReplyIds(): Promise<Map<string, number> | null> {
  const body = await readJson<{ counts: Record<string, number> }>(REPLIES, { counts: {} });
  return body ? new Map(Object.entries(body.counts ?? {})) : null;
}

/** 그 글에 새 답 하나. 글 줄에 숫자로 쌓인다. */
export async function addReply(id: string): Promise<void> {
  const counts = await readReplyIds();
  if (!counts) throw new Error("could not read replies");
  counts.set(id, (counts.get(id) ?? 0) + 1);
  await writeJson(REPLIES, { counts: Object.fromEntries(counts) });
}

/** 읽음 표시(글 + 그 글의 새 답). ids 가 "all" 이면 지금 있는 것 전부. */
export async function markRead(ids: string[] | "all"): Promise<void> {
  const [briefs, read, replies] = await Promise.all([readBriefs(), readReadIds(), readReplyIds()]);
  if (!briefs || !read) return;
  const add = ids === "all" ? briefs.map((b) => b.id) : ids;
  const known = new Set(briefs.map((b) => b.id));
  const next = new Set([...read, ...add].filter((id) => known.has(id)));
  // 팀 대화("team-<slug>")의 새 답도 같은 표에 있다 — 팀이 표에 있는 한 남긴다.
  for (const t of TEAMS) known.add(`team-${t.slug}`);
  if (!(next.size === read.size && [...next].every((id) => read.has(id)))) {
    await writeJson(READ, { read: [...next] });
  }
  if (replies && replies.size) {
    const left = [...replies].filter(([id]) => known.has(id) && !add.includes(id));
    if (left.length !== replies.size) await writeJson(REPLIES, { counts: Object.fromEntries(left) });
  }
}

/**
 * 아이콘 숫자가 어디서 왔는지.
 * briefs = 안 읽은 새 글, replies = 글 아래 대화의 Claude 새 답, teams = 팀 화면 대화의 새 답(팀마다),
 * total = 아이콘 숫자(셋의 합).
 */
export type Unread = {
  briefs: number;
  replies: number;
  teams: { slug: string; name: string; count: number }[];
  total: number;
};

/** 안 읽은 것. 못 읽었으면 null — 아이콘 숫자를 0 으로 지우지 않게. */
export async function unread(): Promise<Unread | null> {
  const [briefs, read, replies] = await Promise.all([readBriefs(), readReadIds(), readReplyIds()]);
  if (!briefs || !read) return null;
  const newBriefs = briefs.filter((b) => !read.has(b.id)).length;
  const replyCount = briefs.reduce((n, b) => n + (replies?.get(b.id) ?? 0), 0);
  const teams = TEAMS.map((t) => ({ slug: t.slug, name: t.shortName, count: replies?.get(`team-${t.slug}`) ?? 0 })).filter(
    (t) => t.count > 0,
  );
  const teamCount = teams.reduce((n, t) => n + t.count, 0);
  return { briefs: newBriefs, replies: replyCount, teams, total: newBriefs + replyCount + teamCount };
}

export async function unreadCount(): Promise<number | null> {
  return (await unread())?.total ?? null;
}

/* ────────────────────────────── 푸시 토큰 ────────────────────────────── */

/** 폰(iOS 셸)의 APNs 기기 토큰. 맥 루프가 읽어서 직접 푸시를 쏜다 — APNs 키는 맥에만 있다. */
export type PushToken = { token: string; env: "prod" | "sandbox"; added: string; seen: string };

export async function readTokens(): Promise<PushToken[] | null> {
  const body = await readJson<{ tokens: PushToken[] }>(TOKENS, { tokens: [] });
  return body ? body.tokens ?? [] : null;
}

export async function writeTokens(tokens: PushToken[]) {
  await writeJson(TOKENS, { tokens });
}

/* ────────────────────────────── 열쇠 ────────────────────────────── */

/** 맥 루프만 브리핑을 쓰고 토큰을 읽는다. */
export const isLoop = (req: Request) =>
  !!process.env.SPORTS_LOOP_KEY && req.headers.get("x-loop-key") === process.env.SPORTS_LOOP_KEY;

/** 아이폰 앱은 자기 토큰을 올리고 안 읽은 수를 묻는다. */
export const isApp = (req: Request) =>
  !!process.env.SPORTS_APP_KEY && req.headers.get("x-app-key") === process.env.SPORTS_APP_KEY;
