import { describe, expect, it } from "vitest";
import { LEVELS } from "@/lib/skin-runner/levels";

describe("LEVELS", () => {
  it("can spawn an obstacle the moment each level starts", () => {
    for (const level of LEVELS) {
      expect(level.roster.some((spawn) => spawn.unlock === 0)).toBe(true);
    }
  });

  it("opens a portal out of every level but the last, which never ends", () => {
    const last = LEVELS[LEVELS.length - 1];

    expect(LEVELS.slice(0, -1).every((level) => level.portal !== null)).toBe(
      true,
    );
    expect(last.portal).toBeNull();
    expect(last.span).toBe(Infinity);
  });

  it("leads each portal to the next level", () => {
    LEVELS.slice(0, -1).forEach((level, index) => {
      expect(level.portal?.kind).toBe(LEVELS[index + 1].id);
    });
  });

  it("only flies obstacles that have altitudes to fly at", () => {
    const flying = LEVELS.flatMap((level) => level.roster).filter(
      (spawn) => spawn.altitudes,
    );

    expect(flying.map((spawn) => spawn.kind).sort()).toEqual([
      "blaze",
      "bullet",
      "phantom",
    ]);
    expect(flying.every((spawn) => (spawn.altitudes?.length ?? 0) > 0)).toBe(
      true,
    );
  });
});
