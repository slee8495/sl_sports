/**
 * 리그 요약 — 하루 한 번, 지금 시즌 중인 리그마다 "오늘의 스코어" 와 순위표 한 장.
 * (2026-12-31 사용자: "현재 진행중인 리그에서 … 리그별로 불렛포인트로 전체정리 및 오늘의 스코어")
 *
 * **리그 목록은 따로 적지 않는다.** `teams.ts` 의 ESPN 프로 팀들이 뛰는 리그가 곧 목록이다 —
 * 팀을 더하면 그 리그도 따라 들어온다. 한국 리그(네이버)는 빠진다.
 *
 * **시즌 중인지는 ESPN 이 정한다.** 날짜 없이 연 스코어보드의 첫 경기가 열흘 안이면 시즌 중이다
 * (비시즌이면 ESPN 이 몇 달 뒤 개막일을 내민다). 달력을 손으로 적어 두지 않는다.
 *
 * 점수·순위는 전부 출처 값이다. 모델은 이걸 받아 리그마다 불렛만 쓴다.
 */

import { espnLeagueDay, espnLeagueNextGame, espnLeagueTable, type LeagueGame } from "./espn";
import { TEAMS } from "./teams";
import { shortDate } from "../format";

export type LeagueDay = {
  /** ESPN 주소의 가운데 — "basketball/nba". 리그 요약 글 안에서 리그를 가리키는 열쇠다. */
  key: string;
  name: string;
  sport: string;
  /** 그날 경기. 못 읽었으면 null. */
  games: LeagueGame[] | null;
  /** 모델에게 넘길 순위표 — "Eastern Conference: 1. Detroit Pistons 26-7 …" 묶음마다 한 줄. 못 읽었으면 null. */
  standings: string[] | null;
};

const IN_SEASON_DAYS = 10;

/** 우리 팀들이 뛰는 ESPN 프로 리그 — 한 번씩만. */
function leagues() {
  const seen = new Map<string, { key: string; name: string; sport: string; level: number }>();
  for (const t of TEAMS) {
    if (t.level !== "pro" || t.source.kind !== "espn" || seen.has(t.source.path)) continue;
    // 순위표는 컨퍼런스(2)까지만 — 디비전 여덟 칸을 다 넘기면 모델이 읽을 것만 늘어난다. 축구는 리그 한 장.
    seen.set(t.source.path, {
      key: t.source.path,
      name: t.league,
      sport: t.sport,
      level: Math.min(t.source.standingsLevel, 2),
    });
  }
  return [...seen.values()];
}

function standingLines(groups: Awaited<ReturnType<typeof espnLeagueTable>>): string[] | null {
  if (!groups) return null;
  return groups.map((g) => {
    const rows = g.rows.map((r, i) => {
      const rec = g.soccer
        ? `${r.wins ?? 0}-${r.ties ?? 0}-${r.losses ?? 0}, ${r.points ?? "?"}pts, GD ${r.differential ?? "?"}`
        : [r.wins, r.losses, r.otLosses ?? (r.ties || null)].filter((x) => x !== null).join("-") +
          (r.points !== null && r.otLosses !== null ? `, ${r.points}pts` : "") +
          (r.streak ? `, ${r.streak}` : "");
      return `${g.ordered ? `${i + 1}. ` : ""}${r.name} ${rec}`;
    });
    return `${g.name}: ${rows.join(" / ")}`;
  });
}

/** 어제 날짜 "2026-12-31" → "2026-12-30". 날짜 글자끼리의 셈이라 시간대와 상관없다. */
function dayBefore(date: string): string {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - 864e5;
  return new Date(t).toISOString().slice(0, 10);
}

/** "Dec 31" — 어제 경기에 붙이는 날짜. 태평양 정오로 만들어 format.ts 로 그린다. */
const shortDay = (date: string) => shortDate(`${date}T12:00:00-08:00`);

/**
 * 오늘(태평양 날짜 `YYYY-MM-DD`) 시즌 중인 리그들. 시즌 중인 리그가 없으면 [].
 * 한 리그의 시즌 여부를 못 읽었으면 그 리그는 빼고 `failed` 에 적는다.
 *
 * **스코어는 끝난 경기만 싣는다**(2027-01-01 사용자: "22시에 요약 오는걸로 바꾸고 이 이후에 끝나는 경기
 * 있으면 내일 요약본에 포함"). 오늘 것 중 아직 안 끝난 경기는 빼고, 내일 요약이 어제(=오늘) 스코어보드를 다시
 * 읽어 **어제 요약에 끝난 경기로 실리지 않은 것**을 날짜를 붙여 앞에 싣는다.
 *
 * `carried` 는 어제 요약에 이미 실린 경기들(리그 열쇠 → 경기 id). 어제 요약이 아예 없으면 null — 그러면
 * 어제 끝난 경기를 전부 싣는다(빠뜨리느니 한 번 더 보는 게 낫다).
 */
export async function leagueDay(
  date: string,
  carried: Map<string, Set<string>> | null,
): Promise<{ leagues: LeagueDay[]; failed: string[] }> {
  const day = date.replaceAll("-", "");
  const prev = dayBefore(date);
  const now = Date.now();
  const failed: string[] = [];
  const out = await Promise.all(
    leagues().map(async (l): Promise<LeagueDay | null> => {
      const next = await espnLeagueNextGame(l.key);
      if (next === null) {
        failed.push(l.name);
        return null;
      }
      const [today, yesterday] = await Promise.all([
        espnLeagueDay(l.key, day),
        espnLeagueDay(l.key, prev.replaceAll("-", "")),
      ]);
      const done = carried?.get(l.key) ?? new Set<string>();
      const late = (yesterday ?? [])
        .filter((g) => g.state === "post" && !done.has(g.id) && !done.has(`${g.away}@${g.home}`))
        .map((g) => ({ ...g, detail: `${g.detail} · ${shortDay(prev)}` }));
      const games = today === null ? null : [...late, ...today.filter((g) => g.state === "post")];
      // 오늘 경기가 있으면 시즌 중. 없으면 다음 경기가 열흘 안인지(NFL 의 주중처럼 빈 날도 시즌이다).
      const soon = next !== "" && new Date(next).getTime() - now < IN_SEASON_DAYS * 864e5;
      if (!games?.length && !today?.length && !soon) return null;
      const table = await espnLeagueTable(l.key, l.level);
      return { key: l.key, name: l.name, sport: l.sport, games, standings: standingLines(table) };
    }),
  );
  return { leagues: out.filter((x): x is LeagueDay => x !== null), failed };
}
