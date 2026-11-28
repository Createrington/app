import { afterEach, describe, expect, it, vi } from "vitest";
import { context2d, createCanvas } from "@/lib/canvas";

describe("canvas", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a canvas of the given size", () => {
    const canvas = createCanvas(64, 32);

    expect([canvas.width, canvas.height]).toEqual([64, 32]);
  });

  it("hands back a 2d context with smoothing off for pixel art", () => {
    const ctx = { imageSmoothingEnabled: true };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );

    expect(context2d(createCanvas(1, 1))).toBe(ctx);
    expect(ctx.imageSmoothingEnabled).toBe(false);
  });

  it("throws when the browser has no 2d context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    expect(() => context2d(createCanvas(1, 1))).toThrow(
      "2D canvas context unavailable",
    );
  });
});
