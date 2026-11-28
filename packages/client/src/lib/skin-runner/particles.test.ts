import { describe, expect, it, vi } from "vitest";
import { Particles } from "@/lib/skin-runner/particles";
import type { View } from "@/lib/skin-runner/view";

function countDrawn(particles: Particles): number {
  const fillRect = vi.fn();
  const view: View = {
    ctx: { fillRect, fillStyle: "" } as unknown as CanvasRenderingContext2D,
    W: 400,
    H: 300,
    texel: 2,
    groundPx: 272,
    worldWidth: 200,
    scroll: 0,
    time: 0,
    nightMix: 0,
  };
  particles.draw(view);
  return fillRect.mock.calls.length;
}

describe("Particles", () => {
  it("kicks up the asked number of dust and sparks", () => {
    const particles = new Particles(() => false);

    particles.dust(30, [200, 180, 140], 3);
    particles.sparkle(30, 10, 2, [255, 255, 255]);

    expect(countDrawn(particles)).toBe(5);
  });

  it("emits nothing when the player prefers reduced motion", () => {
    const particles = new Particles(() => true);

    particles.dust(30, [200, 180, 140], 3);
    particles.sparkle(30, 10, 2, [255, 255, 255]);

    expect(countDrawn(particles)).toBe(0);
  });

  it("lets every particle fade out within its lifetime", () => {
    const particles = new Particles(() => false);
    particles.sparkle(30, 10, 10, [255, 255, 255]);

    particles.update(0.1, 0);
    expect(countDrawn(particles)).toBe(10);

    for (let i = 0; i < 10; i++) particles.update(0.1, 0);
    expect(countDrawn(particles)).toBe(0);
  });

  it("scrolls with the world as well as drifting on its own", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const particles = new Particles(() => false);
    particles.sparkle(50, 10, 1, [255, 255, 255]);

    particles.update(0.1, 10);

    expect(drawnAt(particles)).toEqual([79, 272 - Math.round(11.6 * 2)]);
    vi.restoreAllMocks();
  });
});

function drawnAt(particles: Particles): [number, number] {
  const fillRect = vi.fn();
  particles.draw({
    ctx: { fillRect, fillStyle: "" } as unknown as CanvasRenderingContext2D,
    W: 400,
    H: 300,
    texel: 2,
    groundPx: 272,
    worldWidth: 200,
    scroll: 0,
    time: 0,
    nightMix: 0,
  });
  const [x, y] = fillRect.mock.calls[0] as [number, number];
  return [x, y];
}
