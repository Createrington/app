import { describe, expect, it } from "vitest";
import {
  buildTitleMesh,
  clearSmallRows,
  normalizeTitleText,
  type GeometryOptions,
  type TitleCube,
  type TitleMesh,
} from "@/features/admin/tools/title-generator/engine/geometry";
import type {
  CharacterCube,
  FontCharacters,
  TitleFont,
} from "@/features/admin/tools/title-generator/engine/types";

const FONT: TitleFont = {
  id: "test",
  name: "Test",
  faces: [],
  ends: [],
  height: 10,
  border: 20,
  textureWidth: 100,
  textureHeight: 40,
  baseFont: "test",
  variants: [],
};

function glyph(width: number): CharacterCube[] {
  return [
    {
      from: [0, 0, 0],
      to: [width, 10, 4],
      faces: { north: [0, 0, 16, 8], up: [8, 8, 16, 16] },
    },
  ];
}

const CHARACTERS: FontCharacters = {
  a: glyph(6),
  b: glyph(4),
  "┫": glyph(2),
  "┣": glyph(2),
};

const OPTIONS: GeometryOptions = {
  type: "top",
  flat: false,
  row: 0,
  rowSpacing: 0,
  characterSpacing: 0,
  scale: [1, 1, 1],
  terminators: false,
  disableCharacterShifting: false,
};

function extent(cubes: TitleCube[], axis: 0 | 1 | 2) {
  const values = cubes.flatMap((cube) => [cube.from[axis], cube.to[axis]]);
  return { min: Math.min(...values), max: Math.max(...values) };
}

function width(mesh: TitleMesh) {
  const { min, max } = extent(mesh.cubes, 0);
  return max - min;
}

function build(
  text: string,
  options: Partial<GeometryOptions> = {},
  font: Partial<TitleFont> = {},
  characters: FontCharacters = CHARACTERS,
) {
  return buildTitleMesh(text, { ...FONT, ...font }, characters, {
    ...OPTIONS,
    ...options,
  });
}

describe("normalizeTitleText", () => {
  it("turns an uppercase A into the creeper face and lowercases the rest", () => {
    expect(normalizeTitleText("CreAterington")).toBe("cre😳terington");
  });

  it("keeps a lowercase a as a normal letter", () => {
    expect(normalizeTitleText("Minecraft")).toBe("minecraft");
  });

  it("swaps opening quotes for their glyphs and doubles closing double quotes", () => {
    expect(normalizeTitleText(`'hi' "yo"`)).toBe("😩hi' 😩😩yo''");
  });

  it("trims surrounding whitespace", () => {
    expect(normalizeTitleText("  ab  ")).toBe("ab");
  });
});

describe("buildTitleMesh", () => {
  it("centres the title on the x axis", () => {
    const mesh = build("aa");

    expect(extent(mesh.cubes, 0)).toEqual({ min: -6, max: 6 });
  });

  it("scales face uvs from pixels to the unit square", () => {
    const [cube] = build("a").cubes;

    expect(cube.faces.north).toEqual([0, 0, 1, 0.5]);
    expect(cube.faces.up).toEqual([0.5, 0.5, 1, 1]);
  });

  it("skips characters the font does not have", () => {
    expect(build("a?b").cubes).toHaveLength(2);
  });

  it("tucks shifted letter pairs closer together", () => {
    const font = { shifts: { ab: 2 } };

    expect(width(build("ab", {}, font))).toBe(8);
    expect(width(build("ab", { disableCharacterShifting: true }, font))).toBe(
      10,
    );
  });

  it("puts a gap the width of a space between words", () => {
    expect(width(build("a a"))).toBe(20);
    expect(width(build("a a", {}, { spaceWidth: 2 }))).toBe(14);
  });

  it("uses the font's own space glyph instead of splitting words when it has one", () => {
    const characters = { ...CHARACTERS, " ": glyph(3) };

    expect(width(build("a a", {}, {}, characters))).toBe(15);
  });

  it("wraps the text in terminators when asked or when the font forces them", () => {
    expect(build("a", { terminators: true }).cubes).toHaveLength(3);
    expect(build("a", {}, { forcedTerminators: true }).cubes).toHaveLength(3);
    expect(build("a").cubes).toHaveLength(1);
  });

  it("spaces terminators out with a space when the font asks for it", () => {
    expect(
      width(build("a", { terminators: true }, { terminatorSpace: true })),
    ).toBe(2 + 8 + 6 + 8 + 2);
  });

  it("widens letters apart by the character spacing", () => {
    expect(width(build("ab", { characterSpacing: 3 }))).toBe(13);
  });

  it("stretches the spacer glyph when the font has one", () => {
    const characters = { ...CHARACTERS, "​": glyph(1) };
    const mesh = build("ab", { characterSpacing: 3 }, {}, characters);

    expect(mesh.cubes).toHaveLength(3);
    expect(width(mesh)).toBe(6 + 3 + 4);
  });

  it("scales every axis by the layer scale", () => {
    const mesh = build("a", { scale: [2, 3, 1] });

    expect(width(mesh)).toBe(12);
    const { min, max } = extent(mesh.cubes, 1);
    expect(max - min).toBe(30);
  });

  it("lifts higher top rows above the first one", () => {
    const first = extent(build("a").cubes, 1);
    const second = extent(build("a", { row: 1, rowSpacing: 2 }).cubes, 1);

    expect(second.min - first.min).toBe(10 + 4 + 2);
  });

  it("shrinks small text to about a third of the size", () => {
    expect(width(build("a", { type: "small" }))).toBeCloseTo(2.1);
  });

  it("lays bottom text flat in the tilted view and upright in the flat view", () => {
    expect(build("a", { type: "bottom" }).rotationX).toBe(-90);
    expect(build("a", { type: "bottom", flat: true }).rotationX).toBe(0);
    expect(build("a").rotationX).toBe(0);
  });

  it("puts a border cube around each word when the font draws its own border", () => {
    const mesh = build("a b", {}, { autoBorder: true });

    expect(mesh.cubes).toHaveLength(4);
    const border = mesh.cubes[1];
    expect(border.faces.north).toEqual([0, 0.5, 0.01, 0.525]);
  });
});

describe("clearSmallRows", () => {
  function meshAt(min: number, max: number): TitleMesh {
    return {
      cubes: [{ from: [0, min, 0], to: [1, max, 1], faces: {} }],
      rotationX: 0,
    };
  }

  it("moves bottom text down until it clears the small text", () => {
    const small = meshAt(-10, -5);
    const bottom = meshAt(-12, -8);

    clearSmallRows([
      { type: "small", mesh: small },
      { type: "bottom", mesh: bottom },
    ]);

    expect(extent(bottom.cubes, 1)).toEqual({ min: -17, max: -13 });
    expect(extent(small.cubes, 1)).toEqual({ min: -10, max: -5 });
  });

  it("leaves bottom text alone when it is already clear", () => {
    const bottom = meshAt(-30, -20);

    clearSmallRows([
      { type: "small", mesh: meshAt(-10, -5) },
      { type: "bottom", mesh: bottom },
    ]);

    expect(extent(bottom.cubes, 1)).toEqual({ min: -30, max: -20 });
  });

  it("does nothing without both small and bottom text", () => {
    const bottom = meshAt(-12, -8);

    clearSmallRows([
      { type: "top", mesh: meshAt(-10, -5) },
      { type: "bottom", mesh: bottom },
    ]);

    expect(extent(bottom.cubes, 1)).toEqual({ min: -12, max: -8 });
  });
});
