import { describe, expect, it } from "vitest";
import {
  PLATE_WIDTH,
  plateLetterStart,
  type PlateColumn,
  type PlateDesign,
} from "@createrington/shared/team-tag";
import type { Glyph, PlateAssets } from "@/features/team-tag/render/assets";
import {
  PLATE_ADVANCE,
  plateOps,
  tabNameLine,
  vanillaOps,
} from "@/features/team-tag/render/text";

function glyph(advance: number): Glyph {
  return {
    bitmap: { width: 0, height: 0, data: new Uint8ClampedArray() },
    advance,
  };
}

const COLUMNS: Record<PlateColumn, Glyph> = {
  edge: glyph(1),
  rivet: glyph(1),
  fill: glyph(1),
};

const ASSETS = {
  vanilla: new Map([
    ["a", glyph(6)],
    ["b", glyph(5)],
    ["?", glyph(4)],
  ]),
  plateColumns: COLUMNS,
  plateLetters: new Map([
    ["A", glyph(5)],
    ["B", glyph(5)],
    ["I", glyph(4)],
  ]),
} as unknown as PlateAssets;

const DESIGN: PlateDesign = {
  style: "riveted",
  tag: "ABIA",
  plate: 0x112233,
  letters: 0xffffff,
  plateFade: null,
  letterFade: null,
};

describe("plateOps", () => {
  it("lays one column glyph per plate pixel, edges and rivets at both ends", () => {
    const ops = plateOps(DESIGN, ASSETS).slice(0, PLATE_WIDTH);

    expect(ops.map((op) => op.x)).toEqual(
      Array.from({ length: PLATE_WIDTH }, (_, x) => x),
    );
    expect(ops[0].glyph).toBe(COLUMNS.edge);
    expect(ops[1].glyph).toBe(COLUMNS.rivet);
    expect(ops[2].glyph).toBe(COLUMNS.fill);
    expect(ops[PLATE_WIDTH - 2].glyph).toBe(COLUMNS.rivet);
    expect(ops[PLATE_WIDTH - 1].glyph).toBe(COLUMNS.edge);
    expect(ops.every((op) => op.color === 0x112233)).toBe(true);
  });

  it("fades the plate from the first column to the last", () => {
    const ops = plateOps({ ...DESIGN, plateFade: 0x000000 }, ASSETS);

    expect(ops[0].color).toBe(0x112233);
    expect(ops[PLATE_WIDTH - 1].color).toBe(0x000000);
  });

  it("centres the letters and advances by each glyph", () => {
    const letters = plateOps(DESIGN, ASSETS).slice(PLATE_WIDTH);
    const start = plateLetterStart(DESIGN.tag);

    expect(letters.map((op) => op.x)).toEqual([
      start,
      start + 5,
      start + 10,
      start + 14,
    ]);
    expect(letters.every((op) => op.color === 0xffffff)).toBe(true);
  });

  it("fades the letters from the first to the last", () => {
    const letters = plateOps({ ...DESIGN, letterFade: 0x000000 }, ASSETS).slice(
      PLATE_WIDTH,
    );

    expect(letters[0].color).toBe(0xffffff);
    expect(letters[3].color).toBe(0x000000);
  });

  it("skips letters the font has no glyph for", () => {
    const ops = plateOps({ ...DESIGN, tag: "AZZA" }, ASSETS);

    expect(ops).toHaveLength(PLATE_WIDTH + 2);
  });
});

describe("vanillaOps", () => {
  it("places each character after the advance of the one before", () => {
    const line = vanillaOps("ab", 0xff0000, ASSETS, 10);

    expect(line.ops.map((op) => op.x)).toEqual([10, 16]);
    expect(line.ops.every((op) => op.color === 0xff0000)).toBe(true);
    expect(line.width).toBe(21);
  });

  it("draws a question mark for characters the font lacks", () => {
    const line = vanillaOps("a€", 0xffffff, ASSETS, 0);

    expect(line.ops[1].glyph).toBe(ASSETS.vanilla.get("?"));
    expect(line.width).toBe(10);
  });
});

describe("tabNameLine", () => {
  it("puts the name after the plate and a gap", () => {
    const line = tabNameLine("ab", 0xffffff, DESIGN, ASSETS);
    const name = line.ops.slice(-2);

    expect(name[0].x).toBe(PLATE_ADVANCE);
    expect(line.width).toBe(PLATE_ADVANCE + 11);
  });

  it("starts the name at the left edge without a plate", () => {
    const line = tabNameLine("ab", 0xffffff, null, ASSETS);

    expect(line.ops).toHaveLength(2);
    expect(line.ops[0].x).toBe(0);
    expect(line.width).toBe(11);
  });
});
