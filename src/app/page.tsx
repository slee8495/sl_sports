import { Suspense } from "react";
import Link from "next/link";
import { getShelfCard } from "@/lib/sources";
import { CITIES, TEAMS } from "@/lib/sources/teams";
import { todayLabel } from "@/lib/format";
import { Slate } from "@/components/Slate";
import { Bell } from "@/components/Bell";

// "in 2h" 같은 글자 때문에 매번 그린다. 바깥 요청은 fetch 캐시가 막아 준다.
export const dynamic = "force-dynamic";

/*
  **첫 화면은 갈림길이다.** 도시를 하나 고르면 그 도시의 서가가 나온다.

  그 위에 모든 도시를 합친 "지금 하는 경기" 와 "다음 다섯 경기" 를 둔다. 서가 표지와 같은
  값(`getShelfCard`)이라 캐시를 같이 쓴다.

  **경기 목록은 기다리지 않는다.** 모든 팀을 다 읽어야 나오는 자리라, 출처 하나만 늦어도 앱 전체가
  빈 화면으로 멈췄다. 도시 팻말은 바깥을 안 부르므로 먼저 그리고, 경기 목록은 도착하는 대로 채운다.
*/
export default function Cities() {
  return (
    /*
      넓은 화면(가로 iPad·노트북)에서는 두 단 — 왼쪽은 경기 목록, 오른쪽은 도시 팻말. 휴대폰에서는
      예전처럼 위아래로 이어진다.
    */
    <main className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-12">
      <header className="flex items-start justify-between pt-2 lg:col-span-2">
        <div>
          <p className="text-xs tracking-wide text-faint">{todayLabel()}</p>
          <h1 className="mt-2 text-[22px] leading-tight font-semibold">SL Sports</h1>
        </div>
        {/* 종 — 프리뷰·복기. Blob 을 기다리지 않게 따로 채운다. */}
        <Suspense fallback={<span className="h-9 w-9" />}>
          <Bell />
        </Suspense>
      </header>

      <div className="pb-7 lg:pb-0">
        <Suspense fallback={<p className="mt-5 text-sm text-dim">Loading games…</p>}>
          <HomeSlate />
        </Suspense>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:mt-5 lg:grid-cols-1 xl:gap-5">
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
    </main>
  );
}

async function HomeSlate() {
  const cards = await Promise.all(TEAMS.map(getShelfCard));
  return <Slate cards={cards} />;
}
