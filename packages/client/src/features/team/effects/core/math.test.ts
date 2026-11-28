import { describe, expect, it } from "vitest";
import {
  bump,
  clamp01,
  damp,
  easeInBack,
  easeInCubic,
  easeInOutCubic,
  easeInOutSine,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutElastic,
  lerp,
  rand,
  shortestAngle,
  span,
} from "@/features/team/effects/core/math";

const EASINGS = {
  easeInQuad,
  easeInCubic,
  easeOutCubic,
  easeInOutCubic,
  easeInOutSine,
  easeOutBack,
  easeInBack,
  easeOutElastic,
};

describe("effect math", () => {
  it("clamps to the unit range", () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.25)).toBe(0.25);
    expect(clamp01(4)).toBe(1);
  });

  it("interpolates and extrapolates linearly", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(10, 20, 1.5)).toBe(25);
  });

  it("maps a time into the progress of a window", () => {
    expect(span(1, 2, 4)).toBe(0);
    expect(span(3, 2, 4)).toBe(0.5);
    expect(span(9, 2, 4)).toBe(1);
  });

  it("rolls inside the given range", () => {
    for (let roll = 0; roll < 100; roll++) {
      const value = rand(-3, 5);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThan(5);
    }
  });

  it("damps toward the target without passing it", () => {
    const first = damp(0, 10, 5, 0.1);

    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(10);
    expect(damp(first, 10, 5, 0.1)).toBeGreaterThan(first);
    expect(damp(0, 10, 5, 0)).toBe(0);
    expect(damp(0, 10, 5, 100)).toBeCloseTo(10);
  });

  it("damps the same over one long step as over two short ones", () => {
    const once = damp(0, 10, 3, 0.2);
    const twice = damp(damp(0, 10, 3, 0.1), 10, 3, 0.1);

    expect(once).toBeCloseTo(twice);
  });

  it("turns the short way round", () => {
    expect(shortestAngle(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(shortestAngle(0, (3 * Math.PI) / 2)).toBeCloseTo(-Math.PI / 2);
    expect(shortestAngle(0.1, 0.1 + Math.PI * 4)).toBeCloseTo(0);
    expect(shortestAngle(Math.PI * 1.9, Math.PI * 0.1)).toBeCloseTo(
      Math.PI * 0.2,
    );
  });

  it("bumps up and back down over the unit range", () => {
    expect(bump(0)).toBeCloseTo(0);
    expect(bump(0.5)).toBeCloseTo(1);
    expect(bump(1)).toBeCloseTo(0);
    expect(bump(2)).toBeCloseTo(0);
  });

  it.each(Object.entries(EASINGS))(
    "%s starts at 0 and ends at 1",
    (_, ease) => {
      expect(ease(0)).toBeCloseTo(0);
      expect(ease(1)).toBeCloseTo(1);
    },
  );

  it("eases in and out symmetrically", () => {
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutSine(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25)).toBeCloseTo(1 - easeInOutCubic(0.75));
  });

  it("overshoots on the way out and undershoots on the way in", () => {
    expect(
      Math.max(...[0.6, 0.7, 0.8, 0.9].map((t) => easeOutBack(t))),
    ).toBeGreaterThan(1);
    expect(easeInBack(0.2)).toBeLessThan(0);
    expect(easeOutBack(0.8, 0)).toBeLessThanOrEqual(1);
  });

  it("settles the elastic ease outside the unit range", () => {
    expect(easeOutElastic(-1)).toBe(0);
    expect(easeOutElastic(2)).toBe(1);
  });
});
