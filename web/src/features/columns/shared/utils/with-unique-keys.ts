/**
 * 並べて出す項目に、重ならない key を付ける。
 * 中身の文字を key にしつつ、同じ文字が2回出たら 2つ目から番号を足す
 * （同じ引用や同じ名前を2回書いても、React の key が重ならないようにする）。
 */
export function withUniqueKeys<T>(
  items: readonly T[],
  getLabel: (item: T) => string
): Array<{ key: string; item: T }> {
  const counts = new Map<string, number>();
  return items.map((item) => {
    const label = getLabel(item);
    const count = (counts.get(label) ?? 0) + 1;
    counts.set(label, count);
    return { key: count === 1 ? label : `${label}#${count}`, item };
  });
}
