import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SkinViewer } from "skinview3d";
import { SkinDissolve } from "@/features/team/effects/core/skin-dissolve";

const SIZE = 64;

type Pixels = { width: number; height: number; data: Uint8ClampedArray };

function filled(rgba: number[]): Pixels {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) data.set(rgba, i * 4);
  return { width: SIZE, height: SIZE, data };
}

function at(pixels: Pixels, x: number, y: number): number[] {
  const i = (y * SIZE + x) * 4;
  return [...pixels.data.slice(i, i + 4)];
}

const OLD = [10, 10, 10, 255];
const NEW = [200, 0, 0, 255];
const EDGE = [255, 255, 0] as const;

let skinUrl = 0;

function fakeViewer(width = SIZE) {
  const puts: Pixels[] = [];
  const skin = { modelType: "default", map: { needsUpdate: false } };
  const ctx = {
    getImageData: () => filled(OLD),
    createImageData: () => filled([0, 0, 0, 0]),
    putImageData: (pixels: Pixels) =>
      puts.push({ ...pixels, data: pixels.data.slice() }),
  };
  const viewer = {
    skinCanvas: { width, height: SIZE, getContext: () => ctx },
    playerObject: { skin },
  };
  return { viewer: viewer as unknown as SkinViewer, puts, skin };
}

async function dissolve(width = SIZE) {
  const fake = fakeViewer(width);
  skinUrl += 1;
  const effect = new SkinDissolve(fake.viewer, `/skins/${skinUrl}.png`, {
    sweep: "down",
    edge: EDGE,
    model: "slim",
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { ...fake, effect };
}

describe("SkinDissolve", () => {
  beforeAll(() => {
    const src = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    )!;
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        src.set!.call(this, value);
        queueMicrotask(() => this.dispatchEvent(new Event("load")));
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: () => undefined,
      getImageData: () => filled(NEW),
    } as unknown as CanvasRenderingContext2D);
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("swaps every pixel and the model at the end", async () => {
    const { effect, puts, skin } = await dissolve();

    effect.set(1);

    const frame = puts.slice(-1)[0];
    expect(at(frame, 0, 0)).toEqual(NEW);
    expect(at(frame, 40, 50)).toEqual(NEW);
    expect(skin.modelType).toBe("slim");
    expect(skin.map.needsUpdate).toBe(true);
  });

  it("sweeps down from the head with a lit seam", async () => {
    const { effect, puts } = await dissolve();

    effect.set(0.5);

    const frame = puts.slice(-1)[0];
    expect(at(frame, 10, 10)).toEqual(NEW);
    expect(at(frame, 4, 31)).toEqual(OLD);
    const colours = new Set<string>();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) colours.add(at(frame, x, y).join(","));
    }
    expect(colours.has([...EDGE, 255].join(","))).toBe(true);
  });

  it("skips repainting when the progress lands on the same step", async () => {
    const { effect, puts } = await dissolve();

    effect.set(0.5);
    effect.set(0.501);

    expect(puts).toHaveLength(1);
  });

  it("puts the original skin and model back when disposed", async () => {
    const { effect, puts, skin } = await dissolve();

    effect.set(1);
    effect.dispose();

    expect(at(puts.slice(-1)[0], 0, 0)).toEqual(OLD);
    expect(skin.modelType).toBe("default");
  });

  it("leaves the skin alone when disposed before it started", async () => {
    const { effect, puts } = await dissolve();

    effect.dispose();
    effect.set(1);

    expect(puts).toHaveLength(0);
  });

  it("does nothing on a skin canvas it cannot read", async () => {
    const { effect, puts, skin } = await dissolve(128);

    effect.set(1);

    expect(puts).toHaveLength(0);
    expect(skin.modelType).toBe("default");
  });

  it("waits for the new skin before painting", () => {
    const { viewer, puts } = fakeViewer();
    const effect = new SkinDissolve(viewer, "/skins/pending.png", {
      sweep: "up",
      edge: EDGE,
      model: "default",
    });

    effect.set(1);

    expect(puts).toHaveLength(0);
  });
});
