"use client";

import { useEffect } from "react";

type Bridge = { webkit?: { messageHandlers?: { badge?: { postMessage: (n: number) => void } } } };

/**
 * 아이폰 앱 아이콘의 숫자를 화면의 종 숫자에 맞춘다.
 *
 * 웹뷰 안에서만 일한다(iOS 셸이 `badge` 다리를 단다). 사파리에서는 아무것도 안 한다.
 */
export function BadgeSync({ count }: { count: number }) {
  useEffect(() => {
    (window as unknown as Bridge).webkit?.messageHandlers?.badge?.postMessage(count);
  }, [count]);
  return null;
}
