import { readAudio } from "@/lib/briefAudio";

/*
  브리핑 소리. `?ids=a,b,c` — 하나면 그 글, 여럿이면 차례로 이어 붙인 한 파일("전부 듣기").
  한 파일로 주는 이유: 폰에서 화면을 꺼도 끊기지 않고 이어 듣게(파일을 바꿔 틀면 잠금 화면에서 멈춘다).
  웹 화면 쪽 주소라 PIN 으로 잠긴다.
*/
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, 30);
  const parts = (await Promise.all(ids.map((id) => readAudio(id)))).filter((x): x is Uint8Array => !!x);
  if (!parts.length) return new Response("no audio", { status: 404 });
  const body = Buffer.concat(parts);
  const base = { "content-type": "audio/mpeg", "accept-ranges": "bytes", "cache-control": "private, max-age=3600" };
  // iOS(사파리·WKWebView)는 소리를 bytes 범위로 나눠 달라고 한다 — 206 을 못 주면 재생 자체를 안 한다.
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const size = body.length;
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    return new Response(body.subarray(start, end + 1), {
      status: 206,
      headers: { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(body, { headers: { ...base, "content-length": String(body.length) } });
}
