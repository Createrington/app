import { describe, expect, it } from "vitest";
import { mcHeadsSkin } from "@/lib/external-urls";

describe("mcHeadsSkin", () => {
  it("points at the skin file of the uuid", () => {
    expect(mcHeadsSkin("8667ba71-b85a-4004-af54-457a9734eed7")).toBe(
      "https://mc-heads.net/skin/8667ba71-b85a-4004-af54-457a9734eed7",
    );
  });

  it("escapes characters that would break the path", () => {
    expect(mcHeadsSkin("a/b")).toBe("https://mc-heads.net/skin/a%2Fb");
  });
});
