import { Suspense } from "react";
import Link from "next/link";
import { CITIES, TEAMS } from "@/lib/sources/teams";
import { todayLabel } from "@/lib/format";
import { Bell } from "@/components/Bell";
import { readBriefs, readReadIds, readReplyIds, unread } from "@/lib/briefs";
import { BriefList } from "@/components/BriefList";

export const dynamic = "force-dynamic";

/*
  **첫 화면은 갈림길이다.** 도시를 하나 고르면 그 도시의 서가가 나온다. 맨 아래는 최근 한 달의
  프리뷰·복기(종을 눌러도 같은 목록이 나온다).

  예전에 맨 위에 있던 "Up next · Recent" 경기 목록은 2026-12-21 에 뺐다(사용자: "loading 떠있는건
  없애자. 앞으로는 preview 와 recap 이 있으니 결과 다 알 수 있고 게임 언제인지도 다 알 수 있어").
  모든 팀을 다 읽어야 나오는 자리라 늘 "Loading games…" 로 한참 서 있었다. 경기 일정은 도시 서가와
  팀 화면에 그대로 있다.
*/
export default function Cities() {
  return (
    <main>
      <header className="flex items-start justify-between pt-2 pb-6">
        <div>
          <p className="text-xs tracking-wide text-faint">{todayLabel()}</p>
          <h1 className="mt-2 text-[22px] leading-tight font-semibold">SL Sports</h1>
        </div>
        {/* 종 — 프리뷰·복기. Blob 을 기다리지 않게 따로 채운다. */}
        <Suspense fallback={<span className="h-9 w-9" />}>
          <Bell />
        </Suspense>
      </header>

      {/* 아이콘 숫자가 왜 떴는지 — 새 글 몇 개, 새 답 몇 개. 눌러서 바로 그 목록으로. */}
      <Suspense fallback={null}>
        <WhyBadge />
      </Suspense>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:gap-5">
        {CITIES.map((city) => {
          const teams = TEAMS.filter((t) => t.city === city.key);
          return (
            <Link key={city.key} href={`/${city.key}`} className="group block">
              <div
                className="rounded-[3px] border border-edge bg-riser p-5 transition-transform duration-200 group-hover:-translate-y-1"
                style={{ boxShadow: "0 10px 20px -14px rgba(16,20,28,.5)" }}
              >
                <div className="flex items-baseline justify-between gap-3">
                  {/* 도시 이름은 팻말이지 제목이 아니다. 넓힌 글꼴은 경기 제목에만 쓴다. */}
                  <h2 className="text-[17px] leading-tight font-semibold">{city.name}</h2>
                  <span className="text-xs text-faint">{teams.length} {teams.length === 1 ? "team" : "teams"}</span>
                </div>

                {/* 로고 줄. 이름을 읽지 않고 어느 쪽인지 아는 자리다. */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {teams.map((t) => (
                    <span
                      key={t.slug}
                      className="h-9 w-9 rounded-[3px] p-1.5"
                      style={{ background: `${t.colors.primary}14` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.logo} alt={t.name} className="h-full w-full object-contain" />
                    </span>
                  ))}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="mt-10">
        <div className="flex items-center gap-3">
          <h2 className="wide text-[13px] font-semibold text-dim">Previews &amp; Recaps</h2>
          <span className="h-px flex-1 bg-edge" />
          <Suspense fallback={<span className="text-[11px] text-faint">last 30 days</span>}>
            <SectionCount />
          </Suspense>
        </div>
        <Suspense fallback={<p className="mt-3 text-sm text-dim">Loading…</p>}>
          <Briefs />
        </Suspense>
      </section>
    </main>
  );
}

/** 맨 아래 — 최근 한 달의 프리뷰·복기. */
async function Briefs() {
  const [briefs, read, replies] = await Promise.all([readBriefs(), readReadIds(), readReplyIds()]);
  if (briefs === null) return <p className="mt-3 text-sm text-dim">Couldn&apos;t load previews right now.</p>;
  if (briefs.length === 0) return <p className="mt-3 text-sm text-dim">No previews yet — the first ones arrive after tonight&apos;s run.</p>;
  return <BriefList briefs={briefs} read={read} replies={replies} className="mt-3" />;
}

/** 안 읽은 게 있으면 맨 위에 한 줄 — "새 글 2 · Claude 새 답 1". */
async function WhyBadge() {
  const u = await unread();
  if (!u || u.total === 0) return null;
  const parts = [
    u.briefs ? `${u.briefs} new ${u.briefs === 1 ? "brief" : "briefs"}` : "",
    u.replies ? `${u.replies} new ${u.replies === 1 ? "reply" : "replies"} from Claude` : "",
  ].filter(Boolean);
  return (
    <div className="-mt-2 mb-5 space-y-2">
      {parts.length ? (
        <Link
          href="/briefs"
          className="flex items-center gap-2 rounded-[3px] border border-edge bg-riser px-3.5 py-2.5 text-[13.5px] hover:bg-riser-2"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-loss" />
          <span className="font-semibold">{parts.join(" · ")}</span>
          <span className="ml-auto text-faint">→</span>
        </Link>
      ) : null}
      {/* 팀 화면 대화의 새 답 — 팀마다 한 줄, 누르면 그 팀 대화로. */}
      {u.teams.map((t) => (
        <Link
          key={t.slug}
          href={`/team/${t.slug}#chat`}
          className="flex items-center gap-2 rounded-[3px] border border-edge bg-riser px-3.5 py-2.5 text-[13.5px] hover:bg-riser-2"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-loss" />
          <span className="font-semibold">
            {t.name} chat · {t.count} new {t.count === 1 ? "reply" : "replies"} from Claude
          </span>
          <span className="ml-auto text-faint">→</span>
        </Link>
      ))}
    </div>
  );
}

/** 칸 제목 옆 — 안 읽은 게 있으면 그 수(아이콘 숫자와 같다), 없으면 "last 30 days". */
async function SectionCount() {
  const u = await unread();
  const n = u ? u.briefs + u.replies : 0;
  if (!u || n === 0) return <span className="text-[11px] text-faint">last 30 days</span>;
  return (
    <span className="min-w-[20px] rounded-full bg-loss px-1.5 text-center text-[11.5px] leading-[20px] font-semibold text-white">
      {n}
    </span>
  );
}
