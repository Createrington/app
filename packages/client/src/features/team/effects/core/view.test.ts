import { describe, expect, it } from "vitest";
import type { SkinViewer } from "skinview3d";
import { BASE_BLEED, frameViewer } from "@/features/team/effects/core/view";

function fakeViewer() {
  const viewer = {
    width: 0,
    height: 0,
    fov: 0,
    zoom: 0,
    canvas: { style: { left: "", top: "" } },
    setSize(width: number, height: number) {
      viewer.width = width;
      viewer.height = height;
    },
  };
  return viewer;
}

describe("frameViewer", () => {
  it("leaves a slot untouched without bleed", () => {
    const viewer = fakeViewer();

    frameViewer(
      viewer as unknown as SkinViewer,
      { width: 120, height: 180 },
      {
        x: 1,
        y: 1,
      },
    );

    expect([viewer.width, viewer.height]).toEqual([120, 180]);
    expect(viewer.canvas.style.left).toBe("0px");
    expect(viewer.canvas.style.top).toBe("0px");
    expect(viewer.fov).toBeCloseTo(50);
    expect(viewer.zoom).toBeCloseTo(0.9);
  });

  it("grows the canvas around the slot and centres it", () => {
    const viewer = fakeViewer();

    frameViewer(
      viewer as unknown as SkinViewer,
      { width: 100, height: 200 },
      {
        x: 3,
        y: 2,
      },
    );

    expect([viewer.width, viewer.height]).toEqual([300, 400]);
    expect(viewer.canvas.style.left).toBe("-100px");
    expect(viewer.canvas.style.top).toBe("-100px");
  });

  it("widens the view and zooms out so the player stays the same size", () => {
    const viewer = fakeViewer();

    frameViewer(
      viewer as unknown as SkinViewer,
      { width: 100, height: 200 },
      {
        x: 1,
        y: 2,
      },
    );

    expect(viewer.zoom).toBeCloseTo(0.45);
    expect(Math.tan((viewer.fov * Math.PI) / 360)).toBeCloseTo(
      2 * Math.tan((50 * Math.PI) / 360),
    );
  });

  it("frames the base bleed on whole pixels", () => {
    const viewer = fakeViewer();

    frameViewer(
      viewer as unknown as SkinViewer,
      { width: 111, height: 171 },
      BASE_BLEED,
    );

    expect(Number.isInteger(viewer.width)).toBe(true);
    expect(Number.isInteger(viewer.height)).toBe(true);
    expect(viewer.width).toBeGreaterThan(111);
    expect(viewer.height).toBeGreaterThan(171);
  });
});
