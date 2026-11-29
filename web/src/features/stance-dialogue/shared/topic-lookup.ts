import type { BridgeSeed, DialogueTopic, Side } from "./types";

/** 選ばれた理由の呼び名。実在しないIDは飛ばす。 */
export function reasonLabels(
  topic: DialogueTopic,
  reasonIds: readonly string[]
): string[] {
  return reasonIds.flatMap((id) => {
    const reason = topic.reasons.find((item) => item.id === id);
    return reason ? [reason.label] : [];
  });
}

/** 選ばれた理由に対して、反対の側のAIが先に出す材料のID。 */
export function counterMaterialIds(
  topic: DialogueTopic,
  reasonIds: readonly string[]
): string[] {
  return [
    ...new Set(
      reasonIds.flatMap(
        (id) =>
          topic.reasons.find((reason) => reason.id === id)
            ?.counterMaterialIds ?? []
      )
    ),
  ];
}

/** 選ばれた歩み寄りの種。題材に書いた順で返す。 */
export function selectedSeeds(
  topic: DialogueTopic,
  seedIds: readonly string[]
): BridgeSeed[] {
  return topic.seeds.filter((seed) => seedIds.includes(seed.id));
}

/** 選ばれた理由が、すべてその側の理由として実在するか。 */
export function areReasonsOfSide(
  topic: DialogueTopic,
  side: Side,
  reasonIds: readonly string[]
): boolean {
  return reasonIds.every((id) =>
    topic.reasons.some((reason) => reason.id === id && reason.side === side)
  );
}

/** 選ばれた歩み寄りの種が、すべて実在するか。 */
export function areKnownSeeds(
  topic: DialogueTopic,
  seedIds: readonly string[]
): boolean {
  return seedIds.every((id) => topic.seeds.some((seed) => seed.id === id));
}
