import { get, put } from "@vercel/blob";
import { gateway, generateSpeech } from "ai";
import type { Brief } from "./briefs";
import { findTeam } from "./sources/teams";
import { SPEECH_MODEL_ID, SPEECH_VOICE } from "./ai/model";

/**
 * 브리핑을 소리로(2027-01-01 사용자: "브라우니 스토리플로우 워드플로우 다 이 목소리 쓰는데. 그 목소리로 너가
 * 요약하는 말 내가 다 들을 수 있게끔").
 *
 * 맥 루프가 글을 올린 직후 `/api/briefs/speak` 를 불러 **한 번만** 만든다. mp3 는 Blob(`audio/<id>.mp3`)에
 * 두고, 화면은 그 파일을 튼다 — 들을 때마다 모델을 부르지 않는다. 글 하나에 몇 센트.
 *
 * 읽는 것은 제목과 불렛(리그 요약은 리그별 불렛까지)이다. 스코어 표는 안 읽는다 — 눈으로 보는 게 빠르다.
 */

const path = (id: string) => `audio/${encodeURIComponent(id)}.mp3`;

/** 한 번에 TTS 로 보내는 글자 수. Grok 은 긴 글을 한 번에 안 받는다(Storyflow 가 2,000 에서 끊는다). */
const CHUNK = 1_200;

const KIND_WORD = { preview: "프리뷰", recap: "복기", digest: "오늘의 리그 요약" } as const;

/** 소리로 읽을 글. */
export function spokenText(b: Brief): string {
  const lines: string[] = [];
  if (b.kind === "digest") {
    lines.push(`${KIND_WORD.digest}.`, `${b.headline}.`, ...b.bullets);
    for (const s of b.sections ?? []) {
      if (!s.bullets.length) continue;
      lines.push(`${s.name}.`, ...s.bullets);
    }
  } else {
    const team = findTeam(b.team);
    const vs = b.isHome === false ? "원정" : "홈";
    const score = b.score ? `, ${b.score.ours} 대 ${b.score.theirs}` : "";
    lines.push(`${team?.shortName ?? b.team}, ${b.opponent} ${vs} 경기 ${KIND_WORD[b.kind]}${score}.`, `${b.headline}.`, ...b.bullets);
  }
  // 문장 끝이 없는 불렛은 마침표를 붙여 숨 쉴 자리를 준다.
  return lines.map((l) => l.trim().replace(/([^.!?。])$/, "$1.")).join("\n");
}

function chunks(text: string): string[] {
  const out: string[] = [];
  let buf = "";
  for (const line of text.split("\n")) {
    if (buf && buf.length + line.length + 1 > CHUNK) {
      out.push(buf);
      buf = "";
    }
    // 한 줄이 한도보다 길면(거의 없다) 문장으로 자른다.
    if (line.length > CHUNK) {
      for (const s of line.match(/[^.!?]+[.!?]*/g) ?? [line]) {
        if (buf && buf.length + s.length > CHUNK) {
          out.push(buf);
          buf = "";
        }
        buf += s;
      }
      continue;
    }
    buf = buf ? `${buf}\n${line}` : line;
  }
  if (buf.trim()) out.push(buf);
  return out;
}

/** 이미 만들어 둔 소리가 있나. */
export async function hasAudio(id: string): Promise<boolean> {
  try {
    const r = await get(path(id), { access: "private", useCache: false });
    return !!r && r.statusCode === 200;
  } catch {
    return false;
  }
}

/**
 * 소리를 만들어 Blob 에 둔다. 조각마다 mp3 를 받아 이어 붙인다 — 같은 인코더가 낸 mp3 는 프레임을 이어도
 * 그대로 재생된다(조각 사이에 아주 짧은 틈이 생길 뿐이다).
 */
export async function makeAudio(b: Brief): Promise<number> {
  const parts: Uint8Array[] = [];
  for (const text of chunks(spokenText(b))) {
    const { audio } = await generateSpeech({
      model: gateway.speech(SPEECH_MODEL_ID),
      text,
      voice: SPEECH_VOICE,
      outputFormat: "mp3",
    });
    parts.push(audio.uint8Array);
  }
  const body = Buffer.concat(parts);
  await put(path(b.id), body, {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "audio/mpeg",
  });
  return body.length;
}

/** 저장된 소리. 없거나 못 읽으면 null. */
export async function readAudio(id: string): Promise<Uint8Array | null> {
  try {
    const r = await get(path(id), { access: "private", useCache: false });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    return new Uint8Array(await new Response(r.stream).arrayBuffer());
  } catch {
    return null;
  }
}
