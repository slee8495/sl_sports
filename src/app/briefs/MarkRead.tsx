"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markAllRead, markBriefRead } from "./actions";

/** 펼친 브리핑을 읽음으로. 화면이 그려진 뒤에 한 번 — 링크 미리 읽기로 읽음이 되지 않게. */
export function MarkRead({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    markBriefRead(id).then(() => router.refresh());
  }, [id, router]);
  return null;
}

export function MarkAllRead() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => {
        await markAllRead();
        router.refresh();
      })}
      className="text-xs text-dim underline-offset-2 hover:underline disabled:opacity-50"
    >
      Mark all read
    </button>
  );
}
