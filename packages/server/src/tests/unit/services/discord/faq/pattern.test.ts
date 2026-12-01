import { describe, it, expect } from "vitest";
import { BadRequestError } from "@/errors";
import { compileFaqPattern } from "@/services/discord/faq/pattern";

const LONGEST_MESSAGE = 4000;

function msToMatch(pattern: string, text: string): number {
  const matches = compileFaqPattern("regex", pattern);
  const startedAt = performance.now();
  matches(text);
  return performance.now() - startedAt;
}

describe("compileFaqPattern in regex mode", () => {
  it.each([
    String.raw`((\w+\s?))+$`,
    String.raw`(?:(\w+))*$`,
    "((a+))+$",
    "(a+)+$",
    "(a|aa)+$",
  ])("answers the backtracking attack on %s in bounded time", (pattern) => {
    const attack = `${"a".repeat(LONGEST_MESSAGE - 1)}!`;

    expect(msToMatch(pattern, attack)).toBeLessThan(1000);
  });

  it("matches case-insensitively anywhere in the message", () => {
    const matches = compileFaqPattern("regex", "how.*(register|sign up)");

    expect(matches("Hey, HOW do I Sign Up here?")).toBe(true);
    expect(matches("how do I play")).toBe(false);
  });

  it.each(["(?=a)b", String.raw`(a)\1`, "(unclosed"])(
    "refuses %s with a message an admin can read",
    (pattern) => {
      expect(() => compileFaqPattern("regex", pattern)).toThrow(
        BadRequestError,
      );
      expect(() => compileFaqPattern("regex", pattern)).toThrow(
        /^Invalid regex pattern: /,
      );
    },
  );

  it("refuses repeat counts that make a linear match slow", () => {
    expect(() => compileFaqPattern("regex", ".{0,1000}".repeat(20))).toThrow(
      "Regex pattern is too complex",
    );
  });
});

describe("compileFaqPattern in keywords mode", () => {
  it("matches any keyword and reads regex characters literally", () => {
    const matches = compileFaqPattern("keywords", "sign up, (a+)+$");

    expect(matches("Where do I SIGN UP?")).toBe(true);
    expect(matches("what is (a+)+$ for")).toBe(true);
    expect(matches("aaaa")).toBe(false);
  });

  it("refuses a list without a keyword", () => {
    expect(() => compileFaqPattern("keywords", " , ")).toThrow(BadRequestError);
  });
});
