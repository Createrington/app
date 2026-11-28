import { afterEach, describe, expect, it, vi } from "vitest";
import { loadImage } from "@/lib/image";

class FakeImage {
  static fail = false;
  static last: FakeImage | null = null;

  crossOrigin: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private source = "";

  constructor() {
    FakeImage.last = this;
  }

  get src(): string {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
    queueMicrotask(() => (FakeImage.fail ? this.onerror : this.onload)?.());
  }
}

describe("loadImage", () => {
  afterEach(() => {
    FakeImage.fail = false;
    FakeImage.last = null;
    vi.unstubAllGlobals();
  });

  it("resolves with the image once it loads", async () => {
    vi.stubGlobal("Image", FakeImage);

    const image = await loadImage("/skin.png");

    expect(image).toBe(FakeImage.last);
    expect(FakeImage.last?.src).toBe("/skin.png");
    expect(FakeImage.last?.crossOrigin).toBeNull();
  });

  it("asks for a cross-origin image when told to", async () => {
    vi.stubGlobal("Image", FakeImage);

    await loadImage("https://mc-heads.net/skin/x", {
      crossOrigin: "anonymous",
    });

    expect(FakeImage.last?.crossOrigin).toBe("anonymous");
  });

  it("rejects with a short form of the source when the image fails", async () => {
    vi.stubGlobal("Image", FakeImage);
    FakeImage.fail = true;
    const dataUri = `data:image/png;base64,${"A".repeat(200)}`;

    await expect(loadImage(dataUri)).rejects.toThrow(
      `Failed to load image ${dataUri.slice(0, 64)}`,
    );
  });
});
