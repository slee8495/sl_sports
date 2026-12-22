import Link from "next/link";
import type { Brief } from "@/lib/briefs";
import { findTeam } from "@/lib/sources/teams";
import { gameLabel } from "@/lib/format";
import { KindTag } from "./KindTag";

/** 프리뷰·복기 목록 — 종 화면과 첫 화면 맨 아래가 같이 쓴다. 안 읽은 것은 점이 붙고 글씨가 진하다. */
export function BriefList({ briefs, read, className = "" }: { briefs: Brief[]; read: Set<string> | null; className?: string }) {
  return (
    <ul className={`divide-y divide-edge border-y border-edge ${className}`}>
      {briefs.map((b) => (
        <Row key={b.id} brief={b} unread={!read?.has(b.id)} />
      ))}
    </ul>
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
