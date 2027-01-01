import Link from "next/link";
import type { Brief } from "@/lib/briefs";
import { gameLabel, longDate } from "@/lib/format";
import { KindTag } from "@/components/KindTag";
import { MarkRead } from "../MarkRead";
import { Chat } from "../Chat";
import { publicChat, readChat, syncChat } from "@/lib/briefChat";
import { hasAudio } from "@/lib/briefAudio";
import { Listen } from "@/components/Listen";

/*
  하루 한 번 리그 요약(2026-12-31 사용자: "리그별로 불렛포인트로 전체정리 및 오늘의 스코어").
  리그마다 불렛(맥의 루프가 Claude 로 적은 것)과 그날 스코어(ESPN 스코어보드 값 그대로).
*/
type Section = NonNullable<Brief["sections"]>[number];

export async function DigestPage({ brief }: { brief: Brief }) {
  const [chat, audio] = await Promise.all([
    readChat(brief.id).then((c) => (c ? syncChat(c) : null)).catch(() => null),
    hasAudio(brief.id),
  ]);
  return (
    <main className="mx-auto max-w-2xl">
      <MarkRead id={brief.id} />
      <header className="pt-2 pb-4">
        <Link href="/briefs" className="text-xs tracking-wide text-faint hover:text-dim">
          ← Previews &amp; Recaps
        </Link>
      </header>

      <div className="flex items-center gap-2">
        <KindTag kind="digest" />
        <span className="text-[12px] text-faint">{longDate(brief.startsAt)}</span>
      </div>
      <h1 className="mt-2 text-[19px] leading-snug font-semibold">{brief.headline}</h1>
      {audio ? <Listen ids={[brief.id]} label="Listen" /> : null}
      <Bullets items={brief.bullets} />

      {(brief.sections ?? []).map((s) => (
        <LeagueSection key={s.league} section={s} />
      ))}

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
      <p className="mt-6 text-[11px] text-faint">Written {gameLabel(brief.createdAt)} PT · scores from ESPN</p>

      <Chat id={brief.id} accent="#157f4b" initial={chat ? publicChat(chat) : null} />
    </main>
  );
}

function Bullets({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map((b, i) => (
        <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed">
          <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

function LeagueSection({ section }: { section: Section }) {
  return (
    <section className="mt-8 border-t border-edge pt-4">
      <h2 className="text-[16px] font-semibold">{section.name}</h2>
      <Bullets items={section.bullets} />
      <h3 className="mt-4 text-xs font-semibold text-faint">Today&apos;s scores</h3>
      {section.scores === null ? (
        <p className="mt-1.5 text-[13px] text-dim">Couldn&apos;t load scores.</p>
      ) : section.scores.length === 0 ? (
        <p className="mt-1.5 text-[13px] text-dim">No games today.</p>
      ) : (
        <ul className="mt-1.5 divide-y divide-edge rounded-[3px] border border-edge bg-riser">
          {section.scores.map((g, i) => {
            const awayWon = g.state === "post" && g.awayScore !== null && g.homeScore !== null && g.awayScore > g.homeScore;
            const homeWon = g.state === "post" && g.awayScore !== null && g.homeScore !== null && g.homeScore > g.awayScore;
            return (
              <li key={i} className="flex items-center gap-3 px-3 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1">
                  <span className={`flex justify-between gap-2 ${awayWon ? "font-semibold" : homeWon ? "text-dim" : ""}`}>
                    <span className="truncate">{g.away}</span>
                    <span className="tabular-nums">{g.awayScore ?? ""}</span>
                  </span>
                  <span className={`flex justify-between gap-2 ${homeWon ? "font-semibold" : awayWon ? "text-dim" : ""}`}>
                    <span className="truncate">@ {g.home}</span>
                    <span className="tabular-nums">{g.homeScore ?? ""}</span>
                  </span>
                </span>
                <span className={`w-20 shrink-0 text-right text-[11.5px] ${g.state === "in" ? "font-semibold text-loss" : "text-faint"}`}>
                  {g.detail}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
