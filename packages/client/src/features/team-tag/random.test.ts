import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PLATE_WIDTH,
  blendColor,
  plateLetterStart,
  plateLetterWidth,
} from "@createrington/shared/team-tag";
import { randomColors, readsClearly } from "@/features/team-tag/random";

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(rgb: number): number {
  return (
    0.2126 * channel((rgb >> 16) & 0xff) +
    0.7152 * channel((rgb >> 8) & 0xff) +
    0.0722 * channel(rgb & 0xff)
  );
}

function contrast(a: number, b: number): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function worstContrast(
  colors: ReturnType<typeof randomColors>,
  tag: string,
): number {
  const plateFade = colors.plateFadeOn ? colors.plateFade : null;
  const letterFade = colors.letterFadeOn ? colors.letterFade : null;
  let worst = Infinity;
  let x = plateLetterStart(tag);
  [...tag].forEach((char, i) => {
    const letter = blendColor(colors.letters, letterFade, i, tag.length);
    for (let column = 0; column < plateLetterWidth(char); column++) {
      const plate = blendColor(
        colors.plate,
        plateFade,
        x + column,
        PLATE_WIDTH,
      );
      worst = Math.min(worst, contrast(plate, letter));
    }
    x += plateLetterWidth(char) + 1;
  });
  return worst;
}

function stubRandomWords(words: number[]) {
  let call = 0;
  vi.stubGlobal("crypto", {
    getRandomValues: (array: Uint32Array) => {
      array[0] = words[call++ % words.length];
      return array;
    },
  });
}

describe("readsClearly", () => {
  it("accepts dark letters on a bright plate", () => {
    expect(readsClearly(0xffffff, 0x000000)).toBe(true);
    expect(readsClearly(0xd9a441, 0x3b230e)).toBe(true);
  });

  it("rejects letters too close to the plate colour", () => {
    expect(readsClearly(0x777777, 0x888888)).toBe(false);
    expect(readsClearly(0x2d5b8a, 0x2d5b8a)).toBe(false);
  });

  it("does not care which side is lighter", () => {
    expect(readsClearly(0x000000, 0xffffff)).toBe(
      readsClearly(0xffffff, 0x000000),
    );
  });
});

describe("randomColors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("always rolls a plate whose every letter column reads clearly", () => {
    for (let roll = 0; roll < 40; roll++) {
      const colors = randomColors("WIM0");
      expect(worstContrast(colors, "WIM0")).toBeGreaterThanOrEqual(3);
    }
  });

  it("checks an unfinished tag against the widest letters", () => {
    for (let roll = 0; roll < 20; roll++) {
      const colors = randomColors("AB");
      expect(worstContrast(colors, "MMMM")).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives every colour as a 24 bit RGB value", () => {
    const colors = randomColors("CRTN");
    for (const key of [
      "plate",
      "letters",
      "plateFade",
      "letterFade",
    ] as const) {
      expect(Number.isInteger(colors[key])).toBe(true);
      expect(colors[key]).toBeGreaterThanOrEqual(0);
      expect(colors[key]).toBeLessThanOrEqual(0xffffff);
    }
  });

  it("falls back to white letters without fades when a dark plate never reads", () => {
    stubRandomWords([0x00101010]);

    expect(randomColors("CRTN")).toEqual({
      plate: 0x101010,
      letters: 0xffffff,
      plateFade: 0x101010,
      letterFade: 0x101010,
      plateFadeOn: false,
      letterFadeOn: false,
    });
  });

  it("falls back to black letters when a bright plate never reads", () => {
    stubRandomWords([0x00f0f0f0]);

    const colors = randomColors("CRTN");

    expect(colors.plate).toBe(0xf0f0f0);
    expect(colors.letters).toBe(0x000000);
    expect(colors.plateFadeOn).toBe(false);
    expect(colors.letterFadeOn).toBe(false);
  });
});
