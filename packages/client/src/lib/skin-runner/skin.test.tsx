import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSkinParts } from "@/lib/skin-runner/skin";
import { STEVE_SKIN_DATA_URI } from "@/lib/steve-skin";

const SLIM_PROBE = { x: 55, y: 20 };

interface SkinImage {
  width: number;
  height: number;
  transparent: { x: number; y: number }[];
}

let skins: Record<string, SkinImage | "broken">;
let requested: { src: string; crossOrigin: string | null }[];

class FakeImage {
  crossOrigin: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  width = 0;
  height = 0;
  skin: SkinImage | null = null;

  set src(value: string) {
    requested.push({ src: value, crossOrigin: this.crossOrigin });
    const skin = skins[value] ?? "broken";
    queueMicrotask(() => {
      if (skin === "broken") {
        this.onerror?.();
        return;
      }
      this.skin = skin;
      this.width = skin.width;
      this.height = skin.height;
      this.onload?.();
    });
  }
}

function fakeContext(canvas: HTMLCanvasElement) {
  let source: SkinImage | null = null;
  return {
    imageSmoothingEnabled: true,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    drawImage: (image: unknown) => {
      if (image instanceof FakeImage) source = image.skin;
    },
    getImageData: () => {
      const data = new Uint8ClampedArray(canvas.width * canvas.height * 4).fill(
        255,
      );
      for (const { x, y } of source?.transparent ?? []) {
        data[(y * canvas.width + x) * 4 + 3] = 0;
      }
      return { data, width: canvas.width, height: canvas.height };
    },
    fillRect: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
  };
}

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";
const SKIN_URL = `https://mc-heads.net/skin/${UUID}`;

const nativeGetContext = Reflect.get(
  HTMLCanvasElement.prototype,
  "getContext",
) as unknown;

describe("loadSkinParts", () => {
  beforeEach(() => {
    skins = {};
    requested = [];
    vi.stubGlobal("Image", FakeImage);
    Reflect.set(
      HTMLCanvasElement.prototype,
      "getContext",
      function (this: HTMLCanvasElement) {
        return fakeContext(this) as unknown as CanvasRenderingContext2D;
      },
    );
  });

  afterEach(() => {
    Reflect.set(HTMLCanvasElement.prototype, "getContext", nativeGetContext);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("loads the player's skin cross-origin and cuts it into body parts", async () => {
    skins[SKIN_URL] = { width: 64, height: 64, transparent: [] };

    const parts = await loadSkinParts(UUID);

    expect(requested).toEqual([{ src: SKIN_URL, crossOrigin: "anonymous" }]);
    expect(parts.model).toBe("classic");
    expect(parts.armWidth).toBe(4);
    expect([parts.front.head.width, parts.front.head.height]).toEqual([8, 8]);
    expect([parts.front.body.width, parts.front.body.height]).toEqual([8, 12]);
    expect([parts.side.body.width, parts.side.body.height]).toEqual([4, 12]);
    expect([parts.side.nearLeg.width, parts.side.nearLeg.height]).toEqual([
      4, 12,
    ]);
  });

  it("gives a slim skin three pixel arms", async () => {
    skins[SKIN_URL] = { width: 64, height: 64, transparent: [SLIM_PROBE] };

    const parts = await loadSkinParts(UUID);

    expect(parts.model).toBe("slim");
    expect(parts.armWidth).toBe(3);
    expect(parts.front.rightArm.width).toBe(3);
    expect(parts.front.leftArm.width).toBe(3);
  });

  it("reads an old 64 by 32 skin as classic even where the slim probe is empty", async () => {
    skins[SKIN_URL] = { width: 64, height: 32, transparent: [SLIM_PROBE] };

    const parts = await loadSkinParts(UUID);

    expect(parts.model).toBe("classic");
    expect(parts.front.leftArm.width).toBe(4);
    expect(parts.front.leftLeg.height).toBe(12);
  });

  it("falls back to Steve when the skin service is unreachable", async () => {
    skins[STEVE_SKIN_DATA_URI] = { width: 64, height: 64, transparent: [] };

    const parts = await loadSkinParts(UUID);

    expect(requested.map((request) => request.src)).toEqual([
      SKIN_URL,
      STEVE_SKIN_DATA_URI,
    ]);
    expect(parts.model).toBe("classic");
  });

  it("fails when not even Steve can be loaded", async () => {
    await expect(loadSkinParts(UUID)).rejects.toThrow("Failed to load image");
  });
});
