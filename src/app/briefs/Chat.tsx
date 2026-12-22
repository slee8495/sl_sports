"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicChat } from "@/lib/briefChat";
import { markBriefRead } from "./actions";

/**
 * 글 아래 채팅창. 보내면 맥의 Claude(구독)가 답한다 — 컨트롤 타워를 거쳐 한 번에 하나씩이라
 * 답이 오기까지 수십 초에서 몇 분 걸린다. 기다리는 동안만 몇 초마다 확인한다.
 */
export function Chat({
  id,
  accent,
  initial,
  about = "this game",
  markOnOpen = false,
}: {
  id: string;
  accent: string;
  initial: PublicChat | null;
  /** 제목·안내에 들어가는 말 — "this game", "the Rams". */
  about?: string;
  /** 열면 이 대화의 새 답을 읽음으로(팀 화면). 글 화면은 MarkRead 가 따로 한다. */
  markOnOpen?: boolean;
}) {
  useEffect(() => {
    if (markOnOpen) markBriefRead(id);
  }, [markOnOpen, id]);

  const [chat, setChat] = useState<PublicChat | null>(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = chat?.messages.length ?? 0;

  const load = useCallback(async () => {
    const r = await fetch(`/api/briefs/chat?id=${encodeURIComponent(id)}`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setChat(await r.json());
  }, [id]);

  useEffect(() => {
    if (!chat?.waiting) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [chat?.waiting, load]);

  useEffect(() => {
    if (count) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [count]);

  /*
    보고 있는 동안 답이 오면 그 답은 읽은 것이다. 맥의 "새 답" 표시(notify)가 화면보다 조금 늦게 올 수 있어서
    지금 한 번, 20초 뒤에 한 번 더 지운다 — 안 그러면 본 답 때문에 아이콘에 1 이 남는다.
  */
  const replies = chat?.messages.filter((m) => m.role === "claude").length ?? 0;
  const seen = useRef(replies);
  useEffect(() => {
    if (replies <= seen.current) return;
    seen.current = replies;
    markBriefRead(id);
    const t = setTimeout(() => markBriefRead(id), 20000);
    return () => clearTimeout(t);
  }, [replies, id]);

  async function send() {
    const input = text.trim();
    if (!input || sending) return;
    setSending(true);
    setError(null);
    const r = await fetch("/api/briefs/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, text: input }),
    }).catch(() => null);
    if (r?.ok) {
      setChat(await r.json());
      setText("");
    } else {
      setError((r && (await r.json().catch(() => null))?.error) || "Couldn't send. Try again.");
    }
    setSending(false);
  }

  return (
    <section className="mt-8 border-t border-edge pt-4">
      <h2 className="text-xs font-semibold text-faint">Talk about {about}</h2>

      {chat?.messages.length ? (
        <ul className="mt-3 space-y-3">
          {chat.messages.map((m, i) => (
            <li key={i} className={m.role === "user" ? "flex justify-end" : "flex"}>
              <div
                className={`max-w-[85%] rounded-[10px] px-3 py-2 text-[14.5px] leading-relaxed whitespace-pre-wrap ${
                  m.role === "user" ? "text-white" : "border border-edge bg-riser text-ink"
                }`}
                style={m.role === "user" ? { background: accent } : undefined}
              >
                {m.text}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-dim">Ask anything about {about} — Claude on the Mac answers.</p>
      )}

      {chat?.waiting ? (
        <p className="mt-3 text-[12.5px] text-faint">
          Claude is {chat.status === "running" ? "writing" : "on its way"}…{chat.progress ? ` ${chat.progress}` : ""}
        </p>
      ) : null}
      {error ? <p className="mt-2 text-[12.5px] text-loss">{error}</p> : null}
      <div ref={end} />

      {/* 입력창은 화면 아래에 붙는다 — 긴 글을 내려 읽다가도 바로 묻게. */}
      <div
        className="sticky bottom-0 -mx-5 mt-4 border-t border-edge bg-ground/95 px-5 pt-2.5 backdrop-blur md:-mx-8 md:px-8"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.75rem)" }}
      >
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder={`Message about ${about}…`}
            className="max-h-32 min-h-[42px] flex-1 resize-none rounded-[10px] border border-edge bg-riser px-3 py-2.5 text-[16px] leading-snug outline-none focus:border-dim"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || !text.trim()}
            className="h-[42px] shrink-0 rounded-[10px] px-4 text-[14px] font-semibold text-white disabled:opacity-40"
            style={{ background: accent }}
          >
            {sending ? "…" : "Send"}
          </button>
        </div>
      </div>
    </section>
  );
}
