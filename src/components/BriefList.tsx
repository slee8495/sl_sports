import Link from "next/link";
import type { Brief } from "@/lib/briefs";
import { findTeam } from "@/lib/sources/teams";
import { dayLabel, gameLabel } from "@/lib/format";
import { KindTag } from "./KindTag";

/** 프리뷰·복기 목록 — 종 화면과 첫 화면 맨 아래가 같이 쓴다. 안 읽은 것은 점이 붙고 글씨가 진하다. */
export function BriefList({
  briefs,
  read,
  replies = null,
  className = "",
}: {
  briefs: Brief[];
  read: Set<string> | null;
  /** 채팅에 Claude 새 답이 와 있는 글. */
  replies?: Map<string, number> | null;
  className?: string;
}) {
  return (
    <ul className={`divide-y divide-edge border-y border-edge ${className}`}>
      {briefs.map((b) => (
        <Row key={b.id} brief={b} unread={!read?.has(b.id)} reply={replies?.get(b.id) ?? 0} />
      ))}
    </ul>
  );
}

function Row({ brief, unread, reply }: { brief: Brief; unread: boolean; reply: number }) {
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
          ) : brief.kind === "digest" ? (
            <span className="flex h-full w-full items-center justify-center text-[15px]">🗞</span>
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[11px] text-faint">
            <KindTag kind={brief.kind} />
            {reply ? (
              <span className="shrink-0 font-semibold text-loss">
                {reply === 1 ? "New reply" : `${reply} new replies`}
              </span>
            ) : null}
            <span className="truncate">
              {brief.kind === "digest"
                ? `${(brief.sections ?? []).map((s) => s.name).join(" · ")} · ${dayLabel(brief.startsAt)}`
                : `${team?.shortName ?? brief.team} ${brief.isHome === false ? "@" : "vs"} ${brief.opponent} · ${gameLabel(brief.startsAt)}`}
            </span>
          </span>
          <span className={`mt-1 block text-[15px] leading-snug ${unread || reply ? "font-semibold text-ink" : "text-dim"}`}>
            {brief.headline}
          </span>
        </span>
        {/* 오른쪽 숫자 — 이 줄 때문에 아이콘에 떠 있는 수(새 글 1 + Claude 새 답). */}
        {unread || reply ? (
          <span
            className="mt-1 min-w-[20px] shrink-0 self-start rounded-full bg-loss px-1.5 text-center text-[11.5px] leading-[20px] font-semibold text-white"
            aria-label={`${(unread ? 1 : 0) + reply} unread`}
          >
            {(unread ? 1 : 0) + reply}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
