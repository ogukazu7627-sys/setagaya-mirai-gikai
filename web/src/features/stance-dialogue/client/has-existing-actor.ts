"use client";

import { createBrowserClient } from "@mirai-gikai/supabase";

/**
 * この端末に、すでに利用者（匿名を含む）の印があるか。
 * 続きの対話を読みこむかどうかを決めるために使う。ここでは新しい利用者を作らない。
 */
export async function hasExistingActor() {
  const { data } = await createBrowserClient().auth.getSession();
  return Boolean(data.session);
}
