import { describe, expect, it } from "vitest";
import {
  HEAD_SIZE,
  cropBitmap,
  headOf,
  type Bitmap,
} from "@/features/team-tag/render/assets";

function blank(width: number, height: number): Bitmap {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function paint(bitmap: Bitmap, x: number, y: number, rgba: number[]) {
  bitmap.data.set(rgba, (y * bitmap.width + x) * 4);
}

function read(bitmap: Bitmap, x: number, y: number): number[] {
  const i = (y * bitmap.width + x) * 4;
  return [...bitmap.data.slice(i, i + 4)];
}

describe("cropBitmap", () => {
  it("cuts out a region row by row", () => {
    const source = blank(4, 4);
    paint(source, 1, 2, [1, 2, 3, 4]);
    paint(source, 2, 3, [5, 6, 7, 8]);

    const crop = cropBitmap(source, 1, 2, 2, 2);

    expect(crop.width).toBe(2);
    expect(crop.height).toBe(2);
    expect(read(crop, 0, 0)).toEqual([1, 2, 3, 4]);
    expect(read(crop, 1, 1)).toEqual([5, 6, 7, 8]);
    expect(read(crop, 1, 0)).toEqual([0, 0, 0, 0]);
  });

  it("leaves the source untouched", () => {
    const source = blank(2, 2);
    paint(source, 0, 0, [9, 9, 9, 255]);

    const crop = cropBitmap(source, 0, 0, 1, 1);
    crop.data[0] = 0;

    expect(read(source, 0, 0)).toEqual([9, 9, 9, 255]);
  });
});

describe("headOf", () => {
  it("returns an 8 by 8 head as it is", () => {
    const head = blank(HEAD_SIZE, HEAD_SIZE);

    expect(headOf(head)).toBe(head);
  });

  it("cuts the face out of a full skin", () => {
    const skin = blank(64, 64);
    paint(skin, 8, 8, [10, 20, 30, 255]);
    paint(skin, 15, 15, [40, 50, 60, 255]);

    const head = headOf(skin);

    expect(head.width).toBe(HEAD_SIZE);
    expect(head.height).toBe(HEAD_SIZE);
    expect(read(head, 0, 0)).toEqual([10, 20, 30, 255]);
    expect(read(head, 7, 7)).toEqual([40, 50, 60, 255]);
  });

  it("lays the hat layer over the face", () => {
    const skin = blank(64, 64);
    paint(skin, 8, 8, [0, 0, 0, 255]);
    paint(skin, 40, 8, [200, 100, 50, 255]);
    paint(skin, 9, 8, [100, 100, 100, 255]);

    const head = headOf(skin);

    expect(read(head, 0, 0)).toEqual([200, 100, 50, 255]);
    expect(read(head, 1, 0)).toEqual([100, 100, 100, 255]);
  });

  it("blends a translucent hat by its alpha", () => {
    const skin = blank(64, 64);
    paint(skin, 8, 8, [0, 0, 0, 255]);
    paint(skin, 40, 8, [255, 255, 255, 51]);

    expect(read(headOf(skin), 0, 0)).toEqual([51, 51, 51, 255]);
  });

  it("keeps a hat pixel where the face is see-through", () => {
    const skin = blank(64, 64);
    paint(skin, 40, 8, [255, 0, 0, 255]);

    expect(read(headOf(skin), 0, 0)).toEqual([255, 0, 0, 255]);
  });
});
