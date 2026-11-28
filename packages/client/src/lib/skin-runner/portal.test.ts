import { afterEach, describe, expect, it, vi } from "vitest";
import { interiorPoint, PORTAL_W } from "@/lib/skin-runner/portal";
import { PORTAL_BLOCK } from "@/lib/skin-runner/sprites";

describe("interiorPoint", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("picks a point inside the frame, never on the obsidian", () => {
    const portal = {
      kind: "nether" as const,
      x: 100,
      color: [1, 2, 3] as const,
      entered: false,
    };

    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(interiorPoint(portal)).toEqual({ x: 100 + PORTAL_BLOCK, y: 0 });

    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    const far = interiorPoint(portal);
    expect(far.x).toBeLessThan(100 + PORTAL_W - PORTAL_BLOCK);
    expect(far.y).toBeLessThan(3 * PORTAL_BLOCK);
  });
});
