import { describe, expect, it, vi } from "vitest";
import type { Sprite } from "@/lib/skin-runner/sprites";
import { blit, screenX, screenY, type View } from "@/lib/skin-runner/view";

function viewWith(drawImage = vi.fn()): View {
  return {
    ctx: { drawImage } as unknown as CanvasRenderingContext2D,
    W: 400,
    H: 300,
    texel: 3,
    groundPx: 258,
    worldWidth: 133,
    scroll: 0,
    time: 0,
    nightMix: 0,
  };
}

describe("view", () => {
  it("turns world x into whole screen pixels", () => {
    expect(screenX(viewWith(), 10.4)).toBe(31);
  });

  it("measures height up from the ground line", () => {
    expect(screenY(viewWith(), 0)).toBe(258);
    expect(screenY(viewWith(), 10)).toBe(228);
  });

  it("draws a sprite at whole pixels, scaled to the texel size", () => {
    const drawImage = vi.fn();
    const sprite = { width: 4, height: 6 } as Sprite;

    blit(viewWith(drawImage), sprite, 10.6, 20.2, 2);

    expect(drawImage).toHaveBeenCalledWith(sprite, 11, 20, 24, 36);
  });
});
