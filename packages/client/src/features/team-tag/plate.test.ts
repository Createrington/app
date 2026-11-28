import { describe, expect, it } from "vitest";
import { parsePlateCode } from "@/features/team-tag/plate";

describe("parsePlateCode", () => {
  it("reads a valid design code", () => {
    expect(parsePlateCode("CRP1:R:rail:2D5B8A:FFE49A:p112233")).toEqual({
      style: "riveted",
      tag: "RAIL",
      plate: 0x2d5b8a,
      letters: 0xffe49a,
      plateFade: 0x112233,
      letterFade: null,
    });
  });

  it("gives nothing for a missing code", () => {
    expect(parsePlateCode(null)).toBeNull();
    expect(parsePlateCode("")).toBeNull();
  });

  it("gives nothing for a code that does not parse", () => {
    expect(parsePlateCode("CRP1:R:TOOLONG:2D5B8A:FFE49A")).toBeNull();
    expect(parsePlateCode("hello")).toBeNull();
  });
});
