import { describe, expect, it } from "vitest";
import { clamp } from "@/lib/math";

describe("clamp", () => {
  it("keeps a value inside the range as it is", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it("pulls a value back to the nearest edge", () => {
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });
});
