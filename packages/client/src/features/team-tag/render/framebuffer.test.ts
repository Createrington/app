import { describe, expect, it } from "vitest";
import type { Bitmap, Glyph } from "@/features/team-tag/render/assets";
import { Framebuffer } from "@/features/team-tag/render/framebuffer";

function pixel(fb: Framebuffer, x: number, y: number): number[] {
  const i = (y * fb.width + x) * 4;
  return [...fb.data.slice(i, i + 4)];
}

function bitmap(width: number, height: number, rgba: number[]): Bitmap {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(rgba, i * 4);
  return { width, height, data };
}

function glyph(width: number, height: number): Glyph {
  return {
    bitmap: bitmap(width, height, [255, 255, 255, 255]),
    advance: width + 1,
  };
}

describe("Framebuffer", () => {
  it("starts fully transparent", () => {
    const fb = new Framebuffer(3, 2);

    expect(fb.data).toHaveLength(3 * 2 * 4);
    expect([...fb.data].every((value) => value === 0)).toBe(true);
  });

  it("paints an opaque pixel exactly", () => {
    const fb = new Framebuffer(2, 2);

    fb.blend(1, 0, 10, 20, 30, 1);

    expect(pixel(fb, 1, 0)).toEqual([10, 20, 30, 255]);
    expect(pixel(fb, 0, 0)).toEqual([0, 0, 0, 0]);
  });

  it("mixes a translucent pixel over what is already there", () => {
    const fb = new Framebuffer(1, 1);

    fb.blend(0, 0, 0, 0, 255, 1);
    fb.blend(0, 0, 255, 0, 0, 0.5);

    expect(pixel(fb, 0, 0)).toEqual([128, 0, 128, 255]);
  });

  it("ignores pixels off the buffer and fully transparent ones", () => {
    const fb = new Framebuffer(2, 2);

    fb.blend(-1, 0, 255, 255, 255, 1);
    fb.blend(0, 2, 255, 255, 255, 1);
    fb.blend(2, 0, 255, 255, 255, 1);
    fb.blend(0, 0, 255, 255, 255, 0);

    expect([...fb.data].every((value) => value === 0)).toBe(true);
  });

  it("fills a rectangle with an ARGB colour, end exclusive", () => {
    const fb = new Framebuffer(3, 3);

    fb.fill(1, 1, 3, 2, 0xff336699);

    expect(pixel(fb, 1, 1)).toEqual([0x33, 0x66, 0x99, 255]);
    expect(pixel(fb, 2, 1)).toEqual([0x33, 0x66, 0x99, 255]);
    expect(pixel(fb, 1, 2)).toEqual([0, 0, 0, 0]);
    expect(pixel(fb, 0, 1)).toEqual([0, 0, 0, 0]);
  });

  it("takes the fill alpha from the top byte", () => {
    const fb = new Framebuffer(1, 1);

    fb.fill(0, 0, 1, 1, 0x80000000);

    expect(pixel(fb, 0, 0)).toEqual([0, 0, 0, 128]);
  });

  it("copies a region of a bitmap to a position", () => {
    const fb = new Framebuffer(4, 4);
    const source = bitmap(3, 3, [0, 0, 0, 0]);
    source.data.set([200, 100, 50, 255], (1 * 3 + 2) * 4);

    fb.blit(source, 2, 1, 1, 1, 0, 3);

    expect(pixel(fb, 0, 3)).toEqual([200, 100, 50, 255]);
  });

  it("draws text tinted with a dimmed drop shadow one pixel down and right", () => {
    const fb = new Framebuffer(4, 4);

    fb.text([{ glyph: glyph(1, 1), x: 1, color: 0xff8000 }], 0, 0);

    expect(pixel(fb, 1, 0)).toEqual([255, 128, 0, 255]);
    expect(pixel(fb, 2, 1)).toEqual([64, 32, 0, 255]);
    expect(pixel(fb, 0, 0)).toEqual([0, 0, 0, 0]);
  });

  it("draws the glyph over the shadow of the glyph before it", () => {
    const fb = new Framebuffer(4, 2);

    fb.text(
      [
        { glyph: glyph(1, 1), x: 0, color: 0xffffff },
        { glyph: glyph(1, 1), x: 1, color: 0xffffff },
      ],
      0,
      0,
    );

    expect(pixel(fb, 1, 0)).toEqual([255, 255, 255, 255]);
  });
});
