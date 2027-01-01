import Link from "next/link";
import { notFound } from "next/navigation";
import { readBriefs } from "@/lib/briefs";
import { findTeam } from "@/lib/sources/teams";
import { gameLabel, slashDate } from "@/lib/format";
import { findHighlight } from "@/lib/sources/youtube";
import { nameTokens } from "@/lib/highlight";
import { KindTag } from "@/components/KindTag";
import { MarkRead } from "../MarkRead";
import { Chat } from "../Chat";
import { publicChat, readChat, syncChat } from "@/lib/briefChat";
import { DigestPage } from "./Digest";
import { hasAudio } from "@/lib/briefAudio";
import { Listen } from "@/components/Listen";

export const dynamic = "force-dynamic";

/*
  한 경기의 프리뷰나 복기. 불렛만 읽어도 흐름·선수·감독·팀 사정을 알 수 있게 쓴 것이다.
  점수와 상대·시각은 출처(ESPN·네이버)의 값이고, 불렛은 맥의 루프가 Claude 로 적은 것이다.
*/
export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const briefs = await readBriefs();
  if (briefs === null) {
    return <p className="mt-8 text-sm text-dim">Couldn&apos;t load this brief right now. Pull to refresh.</p>;
  }
  const brief = briefs.find((b) => b.id === decodeURIComponent(id));
  if (!brief) notFound();
  if (brief.kind === "digest") return <DigestPage brief={brief} />;
  const team = findTeam(brief.team);
  /*
    복기에는 하이라이트 링크(2026-12-22 사용자: "recap 에 하이라이트 링크도 달아주면 되"). 팀 화면의 "최근 경기"
    버튼과 같은 찾기 — 영상을 찾으면 그 영상, 못 찾으면 유튜브 검색 결과. 반나절 캐시.
  */
  const highlight =
    brief.kind === "recap" && team
      ? await findHighlight(
          [team.shortName, brief.opponent, "highlights", slashDate(brief.startsAt)].filter(Boolean).join(" "),
          nameTokens(team.name, team.shortName, team.nickname),
          nameTokens(brief.opponent),
          brief.startsAt,
          team.sport,
        ).catch(() => null)
      : null;
  const [chat, audio] = await Promise.all([
    readChat(brief.id).then((c) => (c ? syncChat(c) : null)).catch(() => null),
    hasAudio(brief.id),
  ]);
  const primary = team?.colors.primary ?? "#14171c";
  const onPrimary = team?.colors.onPrimary ?? "#ffffff";

  return (
    <main className="mx-auto max-w-2xl">
      <MarkRead id={brief.id} />
      <header className="pt-2 pb-4">
        <Link href="/briefs" className="text-xs tracking-wide text-faint hover:text-dim">
          ← Previews &amp; Recaps
        </Link>
      </header>

      <div className="rounded-[3px] p-4" style={{ background: primary, color: onPrimary }}>
        <div className="flex items-center gap-3">
          {team ? (
            <span className="h-11 w-11 shrink-0 rounded-[3px] bg-white/95 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={team.logo} alt={team.name} className="h-full w-full object-contain" />
            </span>
          ) : null}
          <div className="min-w-0">
            <p className="text-[11px] tracking-wide opacity-80">
              {brief.kind === "preview" ? "PREVIEW" : "RECAP"} · {gameLabel(brief.startsAt)}
            </p>
            <p className="wide mt-0.5 truncate text-[17px] font-semibold">
              {team?.shortName ?? brief.team} {brief.isHome === false ? "@" : "vs"} {brief.opponent}
            </p>
          </div>
          {brief.score ? (
            <p className="wide ml-auto shrink-0 text-[22px] font-semibold tabular-nums">
              {brief.score.result ? <span className="mr-1.5 text-[13px] opacity-80">{brief.score.result}</span> : null}
              {brief.score.ours}–{brief.score.theirs}
            </p>
          ) : null}
        </div>
      </div>

      {audio ? <Listen ids={[brief.id]} label="Listen" /> : null}

      {highlight ? (
        <a
          href={highlight.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex items-center gap-2.5 rounded-[3px] border border-edge bg-riser px-3.5 py-2.5 hover:bg-riser-2"
        >
          <span className="text-[13px]">▶</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold">Watch highlights</span>
            <span className="block truncate text-[12px] text-faint">{highlight.title ?? "Search on YouTube"}</span>
          </span>
          <span className="text-faint">→</span>
        </a>
      ) : null}

      <div className="mt-5 flex items-center gap-2">
        <KindTag kind={brief.kind} />
      </div>
      <h1 className="mt-2 text-[19px] leading-snug font-semibold">{brief.headline}</h1>

      <ul className="mt-4 space-y-2.5">
        {brief.bullets.map((b, i) => (
          <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed">
            <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: primary }} />
            <span>{b}</span>
          </li>
        ))}
      </ul>

      {brief.sources.length > 0 ? (
        <section className="mt-8 border-t border-edge pt-4">
          <h2 className="text-xs font-semibold text-faint">Sources</h2>
          <ul className="mt-2 space-y-1.5">
            {brief.sources.map((s) => (
              <li key={s.url} className="truncate text-[13px]">
                <a href={s.url} target="_blank" rel="noreferrer" className="text-dim underline-offset-2 hover:underline">
                  {s.title || new URL(s.url).host}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-6 text-[11px] text-faint">Written {gameLabel(brief.createdAt)} PT</p>

      {/* 이 글에 대해 맥의 Claude 와 대화(SL Claude 와 같은 길 — 컨트롤 타워 경유, 구독). */}
      <Chat id={brief.id} accent={primary} initial={chat ? publicChat(chat) : null} />
    </main>
  );
}
