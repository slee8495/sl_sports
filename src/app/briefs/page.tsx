import Link from "next/link";
import { readBriefs, readReadIds, type Brief } from "@/lib/briefs";
import { findTeam } from "@/lib/sources/teams";
import { gameLabel } from "@/lib/format";
import { MarkAllRead } from "./MarkRead";
import { KindTag } from "@/components/KindTag";

export const dynamic = "force-dynamic";

/*
  종을 누르면 오는 곳. 프리뷰·복기가 새것부터 줄 선다. 안 읽은 것은 점이 붙고 글씨가 진하다.
  한 줄을 누르면 그 경기의 불렛으로 간다.
*/
export default async function Briefs() {
  const [briefs, read] = await Promise.all([readBriefs(), readReadIds()]);

  return (
    <main className="mx-auto max-w-2xl">
      <header className="flex items-center justify-between pt-2 pb-5">
        <Link href="/" className="text-xs tracking-wide text-faint hover:text-dim">
          ← SL Sports
        </Link>
        {briefs && briefs.some((b) => !read?.has(b.id)) ? <MarkAllRead /> : null}
      </header>
      <h1 className="text-[22px] leading-tight font-semibold">Previews &amp; Recaps</h1>
      <p className="mt-1 text-xs text-faint">Written once a day, before and after each game.</p>

      {briefs === null ? (
        <p className="mt-8 text-sm text-dim">Couldn&apos;t load briefs right now. Pull to refresh.</p>
      ) : briefs.length === 0 ? (
        <p className="mt-8 text-sm text-dim">No briefs yet. The first ones arrive after tonight&apos;s run.</p>
      ) : (
        <ul className="mt-5 divide-y divide-edge border-y border-edge">
          {briefs.map((b) => (
            <Row key={b.id} brief={b} unread={!read?.has(b.id)} />
          ))}
        </ul>
      )}
    </main>
  );
}

function Row({ brief, unread }: { brief: Brief; unread: boolean }) {
  const team = findTeam(brief.team);
  return (
    <li>
      <Link href={`/briefs/${encodeURIComponent(brief.id)}`} className="flex gap-3 py-3.5 hover:bg-riser-2/60">
        <span
          className="mt-0.5 h-9 w-9 shrink-0 rounded-[3px] p-1.5"
          style={{ background: `${team?.colors.primary ?? "#888888"}14` }}
        >
          {team ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={team.logo} alt={team.name} className="h-full w-full object-contain" />
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[11px] text-faint">
            <KindTag kind={brief.kind} />
            <span className="truncate">
              {team?.shortName ?? brief.team} {brief.isHome === false ? "@" : "vs"} {brief.opponent} ·{" "}
              {gameLabel(brief.startsAt)}
            </span>
          </span>
          <span className={`mt-1 block text-[15px] leading-snug ${unread ? "font-semibold text-ink" : "text-dim"}`}>
            {brief.headline}
          </span>
        </span>
        {unread ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-loss" aria-label="unread" /> : null}
      </Link>
    </li>
  );
}
