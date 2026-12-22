"use server";

import { revalidatePath } from "next/cache";
import { markRead } from "@/lib/briefs";

/** 브리핑을 열면 읽음. 페이지 경로를 거치므로 PIN 잠금(proxy) 뒤에 있다. */
export async function markBriefRead(id: string) {
  await markRead([id]);
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  await markRead("all");
  revalidatePath("/", "layout");
}
