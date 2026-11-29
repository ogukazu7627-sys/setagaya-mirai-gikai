/**
 * フロントマターの日付（YYYY-MM-DD）を「2026年11月29日」の形にする。
 * 日付はその日そのものを表すので、タイムゾーンをまたぐ Date は使わない。
 */
export function formatColumnDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

/**
 * メタデータ用に、日本時間のその日の始まりを ISO 8601 で返す。
 */
export function toColumnIsoDate(date: string): string {
  return `${date}T00:00:00+09:00`;
}
