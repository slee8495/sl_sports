import Link from "next/link";
import { unreadCount } from "@/lib/briefs";
import { BadgeSync } from "./BadgeSync";

/**
 * 종 — 프리뷰·복기가 쌓이는 자리로 가는 문. 안 읽은 게 있으면 숫자가 붙는다.
 *
 * 못 읽었으면(null) 숫자를 안 붙인다. 0 과 "모름" 을 같게 그리지 않는다.
 */
export async function Bell() {
  const unread = await unreadCount();
  return (
    <Link
      href="/briefs"
      aria-label={unread ? `${unread} unread briefs` : "Briefs"}
      className="relative -mr-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full text-dim hover:bg-riser-2"
    >
      <BellIcon />
      {unread ? (
        <span className="absolute top-0.5 right-0.5 min-w-[17px] rounded-full bg-loss px-1 text-center text-[10.5px] leading-[17px] font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
      {unread !== null && <BadgeSync count={unread} />}
    </Link>
  );
}

export function BellIcon({ className = "h-[21px] w-[21px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className} aria-hidden>
      <path
        d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z"
        strokeLinejoin="round"
      />
      <path d="M10 20.5a2 2 0 0 0 4 0" strokeLinecap="round" />
    </svg>
  );
}
