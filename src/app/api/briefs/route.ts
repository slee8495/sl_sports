import { NextResponse } from "next/server";
import { z } from "zod";
import { addBriefs, BriefSchema, isLoop } from "@/lib/briefs";

// 맥 루프가 적은 프리뷰·복기를 올린다. 모양이 틀린 것은 통째로 거절한다 — 반쯤 들어간 불렛을 그리지 않게.
export async function POST(req: Request) {
  if (!isLoop(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = z
    .object({ briefs: z.array(BriefSchema).max(60) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  const total = await addBriefs(parsed.data.briefs);
  return NextResponse.json({ ok: true, added: parsed.data.briefs.length, total });
}
