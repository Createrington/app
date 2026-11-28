import { afterEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, REDUCED_MOTION_QUERY } from "@/lib/motion";

describe("prefersReducedMotion", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is off where there is no window", () => {
    expect(prefersReducedMotion()).toBe(false);
  });

  it("follows the reduced motion media query", () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: true,
      media: query,
    }));
    vi.stubGlobal("window", { matchMedia });

    expect(prefersReducedMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith(REDUCED_MOTION_QUERY);
  });
});
