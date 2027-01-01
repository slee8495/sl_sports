import Link from "next/link";
import { readBriefs, readReadIds, readReplyIds } from "@/lib/briefs";
import { MarkAllRead } from "./MarkRead";
import { BriefList } from "@/components/BriefList";
import { Listen } from "@/components/Listen";
import { hasAudio } from "@/lib/briefAudio";

export const dynamic = "force-dynamic";

/*
  종을 누르면 오는 곳. 프리뷰·복기가 새것부터 줄 선다. 안 읽은 것은 점이 붙고 글씨가 진하다.
  한 줄을 누르면 그 경기의 불렛으로 간다.
*/
export default async function Briefs() {
  const [briefs, read, replies] = await Promise.all([readBriefs(), readReadIds(), readReplyIds()]);

  /*
    전부 듣기 — 안 읽은 글을, 없으면 가장 최근 차례에 올라온 글을 한 파일로 이어서. 우리 팀 글이 먼저,
    리그 요약이 맨 끝(푸시 순서와 같다). 소리가 아직 없는 글은 뺀다.
  */
  const unreadList = (briefs ?? []).filter((b) => !read?.has(b.id));
  const latest = briefs?.[0]?.createdAt;
  const pool = (unreadList.length ? unreadList : (briefs ?? []).filter((b) => b.createdAt === latest)).slice(0, 20);
  const ordered = [...pool.filter((b) => b.kind !== "digest").reverse(), ...pool.filter((b) => b.kind === "digest")];
  const voiced = (await Promise.all(ordered.map(async (b) => ((await hasAudio(b.id)) ? b.id : null)))).filter(
    (x): x is string => !!x,
  );

  return (
    <main className="mx-auto max-w-2xl">
      <header className="flex items-center justify-between pt-2 pb-5">
        <Link href="/" className="text-xs tracking-wide text-faint hover:text-dim">
          ← SL Sports
        </Link>
        {briefs && briefs.some((b) => !read?.has(b.id) || replies?.has(b.id)) ? <MarkAllRead /> : null}
      </header>
      <h1 className="text-[22px] leading-tight font-semibold">Previews &amp; Recaps</h1>
      <p className="mt-1 text-xs text-faint">Written once a day, before and after each game.</p>
      <Listen
        ids={voiced}
        label="Listen to all"
        sub={`${voiced.length} ${unreadList.length ? "unread" : "latest"}`}
      />

      {briefs === null ? (
        <p className="mt-8 text-sm text-dim">Couldn&apos;t load briefs right now. Pull to refresh.</p>
      ) : briefs.length === 0 ? (
        <p className="mt-8 text-sm text-dim">No briefs yet. The first ones arrive after tonight&apos;s run.</p>
      ) : (
        <BriefList briefs={briefs} read={read} replies={replies} className="mt-5" />
      )}
    </main>
  );
}
