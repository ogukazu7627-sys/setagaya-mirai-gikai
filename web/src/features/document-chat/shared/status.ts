import type { DocumentChatStatusItem } from "./types";

/** 日本の時刻での、きょうの日付（YYYY-MM-DD）。 */
function todayInJapan(now: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(
    now
  );
}

/** その日を過ぎたら出さない項目を外す。日付は日本の時刻で比べる。 */
export function currentStatus(
  status: readonly DocumentChatStatusItem[],
  now: Date
): DocumentChatStatusItem[] {
  const today = todayInJapan(now);
  return status.filter((item) => !item.until || today <= item.until);
}

/** 「2026-11-29」を「2026年11月29日」にする。 */
export function formatDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}
