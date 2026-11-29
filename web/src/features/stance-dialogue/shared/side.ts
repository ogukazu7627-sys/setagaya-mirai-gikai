import type { Side, Stance } from "./types";

/** 4段階の立場が、賛成と反対のどちらの側か。 */
export function sideOfStance(stance: Stance): Side {
  return stance === "for" || stance === "lean_for" ? "for" : "against";
}

export function oppositeSide(side: Side): Side {
  return side === "for" ? "against" : "for";
}
