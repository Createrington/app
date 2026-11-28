import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import { prepareLayers } from "@/features/admin/tools/title-generator/engine/pipeline";
import { createLayer } from "@/features/admin/tools/title-generator/engine/settings";
import { makeTexture } from "@/features/admin/tools/title-generator/engine/texture";
import type {
  CharacterCube,
  TitleFont,
} from "@/features/admin/tools/title-generator/engine/types";

vi.mock("@/features/admin/tools/title-generator/engine/texture", () => ({
  makeTexture: vi.fn(),
}));

const FONT: TitleFont = {
  id: "minecraft-ten",
  name: "Minecraft Ten",
  faces: [],
  ends: [],
  height: 44,
  border: 266,
  textureWidth: 1000,
  textureHeight: 320,
  baseFont: "minecraft-ten",
  variants: [],
};

const CATALOG: Catalog = {
  fonts: { "minecraft-ten": FONT },
  baseFonts: ["minecraft-ten"],
  tileables: [],
};

const GLYPH: CharacterCube[] = [
  { from: [0, 0, 0], to: [6, 44, 4], faces: { north: [0, 0, 16, 16] } },
];

const texture = vi.mocked(makeTexture);

function yExtent(cubes: { from: number[]; to: number[] }[]) {
  const values = cubes.flatMap((cube) => [cube.from[1], cube.to[1]]);
  return { min: Math.min(...values), max: Math.max(...values) };
}

beforeEach(() => {
  texture.mockReset();
  texture.mockImplementation(() =>
    Promise.resolve({ width: 1 } as unknown as HTMLCanvasElement),
  );
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      new Response(JSON.stringify({ a: GLYPH, b: GLYPH }), { status: 200 }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("prepareLayers", () => {
  it("builds a mesh and texture for every layer with text", async () => {
    const prepared = await prepareLayers(
      [createLayer({ text: "ab", hue: 1 })],
      CATALOG,
      "tilted",
    );

    expect(prepared).toHaveLength(1);
    expect(prepared[0].mesh.cubes).toHaveLength(2);
    expect(prepared[0].texture).toEqual({ width: 1 });
  });

  it("skips layers that are empty, use a missing font or have no known characters", async () => {
    const prepared = await prepareLayers(
      [
        createLayer({ text: "   ", hue: 2 }),
        createLayer({ text: "ab", font: "gone", hue: 2 }),
        createLayer({ text: "zz", hue: 2 }),
      ],
      CATALOG,
      "tilted",
    );

    expect(prepared).toEqual([]);
  });

  it("makes one texture for texts that share a look", async () => {
    await prepareLayers(
      [createLayer({ text: "a", hue: 3 }), createLayer({ text: "b", hue: 3 })],
      CATALOG,
      "tilted",
    );
    await prepareLayers([createLayer({ text: "ab", hue: 3 })], CATALOG, "flat");

    expect(texture).toHaveBeenCalledTimes(1);
  });

  it("makes a new texture when the look changes", async () => {
    await prepareLayers(
      [createLayer({ text: "a", hue: 4 }), createLayer({ text: "a", hue: 5 })],
      CATALOG,
      "tilted",
    );

    expect(texture).toHaveBeenCalledTimes(2);
  });

  it("tries a texture again after it failed", async () => {
    texture.mockRejectedValueOnce(new Error("Texture failed"));
    const layers = [createLayer({ text: "a", hue: 6 })];

    await expect(prepareLayers(layers, CATALOG, "tilted")).rejects.toThrow(
      "Texture failed",
    );
    await expect(
      prepareLayers(layers, CATALOG, "tilted"),
    ).resolves.toHaveLength(1);
    expect(texture).toHaveBeenCalledTimes(2);
  });

  it("moves bottom text clear of small text in the flat view", async () => {
    const layers = [
      createLayer({ text: "a", type: "small", hue: 7 }),
      createLayer({ text: "a", type: "bottom", row: -3, hue: 7 }),
    ];

    const [small, bottom] = await prepareLayers(layers, CATALOG, "flat");

    expect(yExtent(bottom.mesh.cubes).max).toBeLessThanOrEqual(
      yExtent(small.mesh.cubes).min - 3,
    );
  });
});
