/**
 * 渡した ID のうち、公開されていると確かめられたものだけを返す。
 * 確かめる途中で失敗した ID は、公開されていないものとして扱う
 * （読者を開けないページへ送らないため。ページ全体はエラーにしない）。
 */
export async function filterPublishedBillIds(
  billIds: readonly string[],
  isPublished: (billId: string) => Promise<boolean>,
  onError: (billId: string, error: unknown) => void = () => {}
): Promise<Set<string>> {
  const results = await Promise.all(
    billIds.map(async (billId) => {
      try {
        return await isPublished(billId);
      } catch (error) {
        onError(billId, error);
        return false;
      }
    })
  );
  return new Set(billIds.filter((_, index) => results[index]));
}
