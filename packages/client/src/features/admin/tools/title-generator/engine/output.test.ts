import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  composeOutput,
  hasFixedLayout,
} from "@/features/admin/tools/title-generator/engine/output";
import { DEFAULT_OUTPUT } from "@/features/admin/tools/title-generator/engine/settings";
import type { OutputSettings } from "@/features/admin/tools/title-generator/engine/types";

class FakeGradient {
  stops: [number, string][] = [];
  addColorStop(offset: number, colour: string) {
    this.stops.push([offset, colour]);
  }
}

class FakeContext {
  fillStyle: string | FakeGradient = "";
  imageSmoothingEnabled = true;
  imageSmoothingQuality = "low";
  draws: unknown[][] = [];
  fills: { style: string | FakeGradient; rect: number[] }[] = [];

  drawImage(...args: unknown[]) {
    this.draws.push(args);
  }
  fillRect(...rect: number[]) {
    this.fills.push({ style: this.fillStyle, rect });
  }
  fill() {
    this.fills.push({ style: this.fillStyle, rect: [] });
  }
  beginPath() {}
  roundRect() {}
  putImageData() {}
  createLinearGradient() {
    return new FakeGradient();
  }
  getImageData(_x: number, _y: number, width: number, height: number) {
    return {
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4).fill(255),
    };
  }
}

class FakeCanvas {
  width = 300;
  height = 150;
  ctx = new FakeContext();
  getContext() {
    return this.ctx;
  }
}

function image(width: number, height: number) {
  const canvas = new FakeCanvas();
  canvas.width = width;
  canvas.height = height;
  return canvas as unknown as HTMLCanvasElement;
}

function contextOf(canvas: HTMLCanvasElement) {
  return (canvas as unknown as FakeCanvas).ctx;
}

function compose(
  source: HTMLCanvasElement,
  settings: Partial<OutputSettings> = {},
) {
  return composeOutput(source, { ...DEFAULT_OUTPUT, ...settings });
}

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => new FakeCanvas() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("hasFixedLayout", () => {
  it("fixes the layout only for the Minecraft and Createrington modes", () => {
    expect(hasFixedLayout("minecraft")).toBe(true);
    expect(hasFixedLayout("createrington")).toBe(true);
    expect(hasFixedLayout("normal")).toBe(false);
    expect(hasFixedLayout("square")).toBe(false);
    expect(hasFixedLayout("custom")).toBe(false);
  });
});

describe("composeOutput", () => {
  it("keeps the render's size in the normal layout", () => {
    const out = compose(image(640, 200));

    expect([out.width, out.height]).toEqual([640, 200]);
  });

  it("adds the padding on every side", () => {
    const out = compose(image(640, 200), { padding: 20 });

    expect([out.width, out.height]).toEqual([680, 240]);
    expect(contextOf(out).draws[0].slice(1)).toEqual([20, 20]);
  });

  it("centres the render on a square as wide as its longest side", () => {
    const source = image(640, 200);
    const out = compose(source, { mode: "square" });

    expect([out.width, out.height]).toEqual([640, 640]);
    const layout = contextOf(out).draws[0][0] as HTMLCanvasElement;
    expect(contextOf(layout).draws[0]).toEqual([source, 0, 220]);
  });

  it("fits the render inside the custom size", () => {
    const source = image(200, 100);
    const out = compose(source, {
      mode: "custom",
      resolutionWidth: 400,
      resolutionHeight: 400,
    });

    expect([out.width, out.height]).toEqual([400, 400]);
    const layout = contextOf(out).draws[0][0] as HTMLCanvasElement;
    expect(contextOf(layout).draws[0]).toEqual([source, 0, 100, 400, 200]);
  });

  it("makes a 512 tile for Createrington and ignores padding and background", () => {
    const source = image(816, 204);
    const out = compose(source, {
      mode: "createrington",
      padding: 50,
      backgroundColourEnabled: true,
    });

    expect([out.width, out.height]).toEqual([512, 512]);
    expect(contextOf(out).fills).toEqual([]);
    const tile = contextOf(contextOf(out).draws[0][0] as HTMLCanvasElement);
    expect(tile.fills[0].style).toBe("#0f0f13");
    expect(tile.draws[0]).toEqual([source, 52, 205, 408, 102]);
  });

  it("keeps small renders crisp when the Createrington tile scales them up", () => {
    const out = compose(image(100, 50), { mode: "createrington" });

    const tile = contextOf(contextOf(out).draws[0][0] as HTMLCanvasElement);
    expect(tile.imageSmoothingEnabled).toBe(false);
  });

  it("lays out a 1.20 title texture at 1024 by 256", () => {
    const out = compose(image(800, 200), { mode: "minecraft" });

    expect([out.width, out.height]).toEqual([1024, 256]);
  });

  it("lays out a Mojang Studios texture as a square of half the padded width", () => {
    const out = compose(image(400, 100), {
      mode: "minecraft",
      minecraftMode: "mojang",
    });

    expect([out.width, out.height]).toEqual([204, 204]);
  });

  it("shrinks renders wider than 1024 before laying them out for Minecraft", () => {
    const out = compose(image(2048, 512), {
      mode: "minecraft",
      minecraftMode: "mojang",
    });

    expect([out.width, out.height]).toEqual([516, 516]);
  });

  it("fills the background with the chosen colour", () => {
    const out = compose(image(100, 50), {
      backgroundColourEnabled: true,
      backgroundColour: "#123456",
      padding: 5,
    });

    expect(contextOf(out).fills).toEqual([
      { style: "#123456", rect: [0, 0, 110, 60] },
    ]);
  });

  it("fades the background from top to bottom colour when the gradient is on", () => {
    const out = compose(image(100, 50), {
      backgroundColourEnabled: true,
      backgroundColour: "#111111",
      backgroundColour2Enabled: true,
      backgroundColour2: "#eeeeee",
    });

    const [fill] = contextOf(out).fills;
    expect((fill.style as FakeGradient).stops).toEqual([
      [0, "#111111"],
      [1, "#eeeeee"],
    ]);
  });

  it("leaves the background transparent by default", () => {
    expect(contextOf(compose(image(100, 50))).fills).toEqual([]);
  });
});
