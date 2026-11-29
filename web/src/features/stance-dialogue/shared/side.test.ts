import { describe, expect, it } from "vitest";
import { oppositeSide, sideOfStance } from "./side";

describe("sideOfStance", () => {
  it("賛成と、どちらかといえば賛成は、賛成の側", () => {
    expect(sideOfStance("for")).toBe("for");
    expect(sideOfStance("lean_for")).toBe("for");
  });

  it("反対と、どちらかといえば反対は、反対の側", () => {
    expect(sideOfStance("against")).toBe("against");
    expect(sideOfStance("lean_against")).toBe("against");
  });
});

describe("oppositeSide", () => {
  it("賛成の反対側は反対、反対の反対側は賛成", () => {
    expect(oppositeSide("for")).toBe("against");
    expect(oppositeSide("against")).toBe("for");
  });
});
