import { NextResponse } from "next/server";
import { z } from "zod";
import { isLoop, readBriefs } from "@/lib/briefs";
import { hasAudio, makeAudio } from "@/lib/briefAudio";

// 맥 루프가 글을 올린 직후 부른다: 이 글들을 소리로 만들어 둬라. 이미 있으면 건너뛴다.
export const maxDuration = 300;

export async function POST(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = z.object({ ids: z.array(z.string()).max(60) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  const briefs = await readBriefs();
  if (!briefs) return NextResponse.json({ error: "could not read briefs" }, { status: 503 });

  const want = briefs.filter((b) => parsed.data.ids.includes(b.id));
  const results = await Promise.all(
    want.map(async (b) => {
      try {
        if (await hasAudio(b.id)) return { id: b.id, ok: true, skipped: true };
        return { id: b.id, ok: true, bytes: await makeAudio(b) };
      } catch (e) {
        console.error("[speak]", b.id, e);
        return { id: b.id, ok: false, error: e instanceof Error ? e.message.slice(0, 200) : String(e) };
      }
    }),
  );
  return NextResponse.json({ results });
}
