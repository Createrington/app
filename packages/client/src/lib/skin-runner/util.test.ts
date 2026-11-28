import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hash,
  mix,
  pick,
  rand,
  rgb,
  rgba,
  smoothstep,
} from "@/lib/skin-runner/util";

describe("colours", () => {
  it("writes rgb and rgba strings", () => {
    expect(rgb([10, 20, 30])).toBe("rgb(10, 20, 30)");
    expect(rgba([10, 20, 30], 0.5)).toBe("rgba(10, 20, 30, 0.5)");
  });

  it("mixes two colours and rounds each channel", () => {
    expect(mix([0, 0, 0], [255, 100, 11], 0)).toBe("rgb(0, 0, 0)");
    expect(mix([0, 0, 0], [255, 100, 11], 0.5)).toBe("rgb(128, 50, 6)");
    expect(mix([0, 0, 0], [255, 100, 11], 1)).toBe("rgb(255, 100, 11)");
  });
});

describe("hash", () => {
  it("gives the same value for the same input and stays within 0 and 1", () => {
    const values = Array.from({ length: 50 }, (_, n) => hash(n, 7));

    expect(values).toEqual(Array.from({ length: 50 }, (_, n) => hash(n, 7)));
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(40);
  });

  it("changes with the seed", () => {
    expect(hash(3, 1)).not.toBe(hash(3, 2));
  });
});

describe("smoothstep", () => {
  it("is flat outside the edges and eases in between", () => {
    expect(smoothstep(0, 10, -5)).toBe(0);
    expect(smoothstep(0, 10, 15)).toBe(1);
    expect(smoothstep(0, 10, 5)).toBe(0.5);
    expect(smoothstep(0, 10, 2)).toBeLessThan(0.2);
  });
});

describe("random helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rand spreads Math.random across the range", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.25);

    expect(rand(10, 20)).toBe(12.5);
  });

  it("pick takes the item at the rolled position", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.7);

    expect(pick(["a", "b", "c"])).toBe("c");
  });

  it("pick refuses an empty list", () => {
    expect(() => pick([])).toThrow("pick from empty list");
  });
});
