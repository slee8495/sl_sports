import { NextResponse } from "next/server";
import { getPrograms } from "@/lib/sources";
import { TEAMS } from "@/lib/sources/teams";
import { leagueDay } from "@/lib/sources/leagues";
import { pacificDate } from "@/lib/format";
import { DIGEST_TEAM, isLoop, readBriefs } from "@/lib/briefs";

/*
  맥 루프가 하루 한 번 묻는다: "오늘 무엇을 적으면 되나."

  - **프리뷰**: 지금부터 30시간 안에 시작하는 경기(밤 22:00 에 돌면 내일 밤 경기와 그다음 날
    새벽 KBO·아침 EPL 까지 걸린다). 하루 한 번이라 30시간이면 빠지는 경기가 없다.
  - **복기**: 지난 48시간 안에 시작해서 끝난 경기.
  - **리그 요약**(2026-12-31): 오늘(태평양 날짜) 시즌 중인 리그마다 끝난 경기 스코어와 순위표. 하루 하나.
    22시 차례 뒤에 끝난 어제 경기는 다음 날 요약에 날짜를 붙여 실린다(2027-01-01).
  - 이미 적은 것은 뺀다. 그래서 빈 날에는 빈 목록이 오고, 루프는 모델을 안 부르고 끝난다.

  값(상대·시각·점수·전적·부상자·순위)은 전부 출처에서 온 것이다. 모델은 이걸 받아서 불렛만 쓴다.
*/
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AHEAD_H = 30;
const BEHIND_H = 48;

export async function GET(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const existing = await readBriefs();
  if (existing === null) return NextResponse.json({ error: "could not read briefs" }, { status: 503 });
  const have = new Set(existing.map((b) => b.id));

  const now = Date.now();
  const jobs: unknown[] = [];
  const failed: string[] = [];

  const today = pacificDate(new Date(now));
  const digestId = `${DIGEST_TEAM}-${today}-digest`;
  // 어제 요약에 끝난 경기로 실린 것 — 22시 이후에 끝난 어제 경기만 오늘 요약에 싣기 위해.
  const yesterday = pacificDate(new Date(now - 864e5));
  const prevDigest = existing.find((b) => b.id === `${DIGEST_TEAM}-${yesterday}-digest`);
  const carried = prevDigest
    ? new Map(
        (prevDigest.sections ?? []).map((s) => [
          s.league,
          new Set((s.scores ?? []).filter((g) => g.state === "post").flatMap((g) => [g.id ?? "", `${g.away}@${g.home}`])),
        ]),
      )
    : null;
  const digest = have.has(digestId) ? null : leagueDay(today, carried);

  await Promise.all(
    TEAMS.map(async (team) => {
      const programs = await getPrograms(team);
      if (programs === null) {
        failed.push(team.slug);
        return;
      }
      for (const p of programs) {
        for (const g of p.games) {
          if (!g.startsAt) continue;
          const t = new Date(g.startsAt).getTime();
          let kind: "preview" | "recap" | null = null;
          if (g.status === "scheduled" && t > now && t <= now + AHEAD_H * 36e5) kind = "preview";
          if (g.status === "final" && t >= now - BEHIND_H * 36e5 && t <= now) kind = "recap";
          if (!kind) continue;
          const id = `${team.slug}-${g.id}-${kind}`;
          if (have.has(id)) continue;
          jobs.push({
            id,
            kind,
            team: team.slug,
            teamName: team.name,
            league: team.league,
            sport: team.sport,
            gameId: g.id,
            opponent: g.opponent.name,
            isHome: g.isHome,
            neutralSite: g.neutralSite,
            startsAt: g.startsAt,
            venue: g.venue,
            broadcast: g.broadcast,
            note: g.note,
            score:
              kind === "recap" && g.ourScore !== null && g.theirScore !== null
                ? { ours: g.ourScore, theirs: g.theirScore, result: g.result }
                : null,
            shootout: g.shootout,
            record: p.snapshot.record,
            standing: p.snapshot.standingSummary,
            injuries: (p.injuries ?? [])
              .slice(0, 12)
              .map((i) => `${i.player} — ${i.status}${i.detail ? ` (${i.detail})` : ""}`),
          });
        }
      }
    }),
  );

  if (digest) {
    const { leagues, failed: lf } = await digest;
    for (const name of lf) failed.push(`league:${name}`);
    if (leagues.length) {
      jobs.push({
        id: digestId,
        kind: "digest",
        team: DIGEST_TEAM,
        gameId: today,
        date: today,
        // 태평양 정오 — 화면의 날짜 글자가 UTC 자정 때문에 하루 앞으로 밀리지 않게.
        startsAt: new Date(`${today}T12:00:00-08:00`).toISOString(),
        leagues: leagues.map((l) => ({
          league: l.key,
          name: l.name,
          sport: l.sport,
          games: l.games,
          standings: l.standings,
        })),
      });
    }
  }

  return NextResponse.json({ at: new Date(now).toISOString(), jobs, failed });
}
