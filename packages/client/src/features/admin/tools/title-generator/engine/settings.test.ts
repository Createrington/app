import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import {
  applyPreset,
  createLayer,
  defaultTextureId,
  exportPreset,
  fontSwitchPatch,
  geometryOptions,
  parsePreset,
  PRESET_TYPE,
  PresetError,
  repairLayer,
  resolveTextureArgs,
  styleDefaults,
  WORDMARK_LAYERS,
} from "@/features/admin/tools/title-generator/engine/settings";
import type { TitleFont } from "@/features/admin/tools/title-generator/engine/types";

function font(id: string, patch: Partial<TitleFont> = {}): TitleFont {
  return {
    id,
    name: id,
    faces: [],
    ends: [],
    height: 44,
    border: 266,
    textureWidth: 1000,
    textureHeight: 320,
    baseFont: id,
    variants: [],
    ...patch,
  };
}

const CATALOG: Catalog = {
  fonts: {
    "minecraft-ten": font("minecraft-ten", {
      variants: ["minecraft-ten-bold"],
    }),
    "minecraft-ten-bold": font("minecraft-ten-bold", {
      baseFont: "minecraft-ten",
    }),
    pixel: font("pixel", { characterSpacing: 2 }),
  },
  baseFonts: ["minecraft-ten", "pixel"],
  tileables: [
    {
      id: "cobblestone",
      name: "Cobblestone",
      author: "Mojang",
      path: "minecraft",
      variants: { mossy: { name: "Mossy", path: "minecraft" } },
    },
    { id: "stone", name: "Stone", author: "Mojang", path: "minecraft" },
  ],
};

const TEXTURES: Record<string, unknown> = {
  "minecraft-ten": {
    textures: {
      flat: {},
      cracked: { variants: { gold: { name: "Gold" } } },
      bevelled_gold: {},
    },
    overlays: { scratches: {} },
  },
  "minecraft-ten-bold": {
    textures: { flat: {}, smooth: {} },
    overlays: {},
  },
  pixel: { textures: { flat: {} } },
};

beforeEach(() => {
  vi.stubGlobal("fetch", (url: string) => {
    const match = /fonts\/([^/]+)\/textures\.json$/.exec(url);
    const body = match ? TEXTURES[match[1]] : undefined;
    return Promise.resolve(
      body
        ? new Response(JSON.stringify(body), { status: 200 })
        : new Response(null, { status: 404 }),
    );
  });
  return () => vi.unstubAllGlobals();
});

describe("createLayer", () => {
  it("starts an empty top layer in Minecraft Ten with the cracked texture", () => {
    const layer = createLayer();

    expect(layer).toMatchObject({
      text: "",
      type: "top",
      font: "minecraft-ten",
      texture: "cracked",
      textureSource: "premade",
    });
  });

  it("gives every new layer its own id but keeps one that is passed in", () => {
    expect(createLayer().id).not.toBe(createLayer().id);
    expect(createLayer({ id: "kept" }).id).toBe("kept");
  });

  it("applies the overrides on top of the defaults", () => {
    expect(createLayer({ text: "Hi", row: 2 })).toMatchObject({
      text: "Hi",
      row: 2,
      type: "top",
    });
  });
});

describe("styleDefaults", () => {
  it("resets the style settings without touching the text or font", () => {
    const defaults = styleDefaults();

    expect(defaults).toMatchObject({
      hue: 0,
      saturation: 100,
      overlay: "none",
      edgeBrightness: 35,
    });
    expect("text" in defaults).toBe(false);
    expect("font" in defaults).toBe(false);
  });
});

describe("WORDMARK_LAYERS", () => {
  it("builds the Createrington wordmark from a top and a bottom text", () => {
    expect(
      WORDMARK_LAYERS().map(({ text, type, texture }) => ({
        text,
        type,
        texture,
      })),
    ).toEqual([
      { text: "Minecraft", type: "top", texture: "cracked" },
      { text: "CreAterington", type: "bottom", texture: "bevelled_gold" },
    ]);
  });
});

describe("defaultTextureId", () => {
  it("prefers the second texture, then the first, then flat", () => {
    const entry = (id: string) => ({ id, name: id });

    expect(
      defaultTextureId({
        textures: [entry("flat"), entry("cracked")],
        overlays: [],
      }),
    ).toBe("cracked");
    expect(defaultTextureId({ textures: [entry("only")], overlays: [] })).toBe(
      "only",
    );
    expect(defaultTextureId({ textures: [], overlays: [] })).toBe("flat");
  });
});

describe("fontSwitchPatch", () => {
  it("switches to a variant and remembers its base font", async () => {
    expect(await fontSwitchPatch("minecraft-ten-bold", CATALOG)).toEqual({
      font: "minecraft-ten-bold",
      baseFont: "minecraft-ten",
      fontVariant: "minecraft-ten-bold",
      texture: "smooth",
      variant: null,
      overlay: "none",
      characterSpacing: 0,
    });
  });

  it("clears the variant and takes the font's own spacing for a base font", async () => {
    expect(await fontSwitchPatch("pixel", CATALOG)).toMatchObject({
      font: "pixel",
      fontVariant: null,
      texture: "flat",
      characterSpacing: 2,
    });
  });
});

describe("repairLayer", () => {
  it("returns nothing for a layer that already fits the catalog", async () => {
    expect(await repairLayer(createLayer(), CATALOG)).toBeNull();
  });

  it("falls back to the base font when the variant is gone", async () => {
    const layer = createLayer({ font: "gone", baseFont: "pixel" });

    expect(await repairLayer(layer, CATALOG)).toMatchObject({ font: "pixel" });
  });

  it("falls back to Minecraft Ten when the base font is gone too", async () => {
    const layer = createLayer({ font: "gone", baseFont: "also-gone" });

    expect(await repairLayer(layer, CATALOG)).toMatchObject({
      font: "minecraft-ten",
      texture: "cracked",
    });
  });

  it("replaces a texture, variant, overlay and tileable the font no longer has", async () => {
    const layer = createLayer({
      texture: "missing",
      variant: "gold",
      overlay: "missing",
      tileable: "missing",
      tileableVariant: "mossy",
    });

    expect(await repairLayer(layer, CATALOG)).toEqual({
      texture: "cracked",
      variant: null,
      overlay: "none",
      tileable: "cobblestone",
      tileableVariant: null,
    });
  });

  it("drops only the variant when the texture stays but the variant is gone", async () => {
    const layer = createLayer({
      variant: "rusty",
      tileableVariant: "dusty",
    });

    expect(await repairLayer(layer, CATALOG)).toEqual({
      variant: null,
      tileableVariant: null,
    });
  });
});

describe("resolveTextureArgs", () => {
  it("uses the premade texture and variant for a premade layer", () => {
    const args = resolveTextureArgs(createLayer({ variant: "gold" }));

    expect(args).toMatchObject({
      texture: "cracked",
      variant: "gold",
      tileable: null,
      gradientColours: null,
      customTexture: null,
    });
  });

  it("draws a tileable on the flat texture", () => {
    const args = resolveTextureArgs(
      createLayer({ textureSource: "tileable", tileableVariant: "mossy" }),
    );

    expect(args).toMatchObject({
      texture: "flat",
      variant: null,
      tileable: "cobblestone",
      tileableVariant: "mossy",
    });
  });

  it("passes the five gradient colours for a gradient layer", () => {
    const args = resolveTextureArgs(
      createLayer({ textureSource: "gradient", gradientColour4: "#000000" }),
    );

    expect(args.gradientColours).toEqual([
      "#FFCF76",
      "#FFA3A3",
      "#F4C1A4",
      "#E19A3E",
      "#000000",
    ]);
  });

  it("keeps the last source while no file has been uploaded", () => {
    const args = resolveTextureArgs(
      createLayer({ textureSource: "file", lastTextureSource: "tileable" }),
    );

    expect(args).toMatchObject({
      tileable: "cobblestone",
      customTexture: null,
    });
  });

  it("uses the uploaded texture and overlay once they are there", () => {
    const args = resolveTextureArgs(
      createLayer({
        textureSource: "file",
        customTexture: "data:image/png;base64,AA",
        overlaySource: "file",
        customOverlay: "data:image/png;base64,BB",
      }),
    );

    expect(args).toMatchObject({
      texture: "flat",
      customTexture: "data:image/png;base64,AA",
      customOverlay: "data:image/png;base64,BB",
    });
  });

  it("ignores a stored overlay upload while the overlay source is premade", () => {
    const args = resolveTextureArgs(
      createLayer({ customOverlay: "data:image/png;base64,BB" }),
    );

    expect(args.customOverlay).toBeNull();
  });
});

describe("geometryOptions", () => {
  it("passes the layer's placement and scale to the mesh builder", () => {
    const layer = createLayer({
      type: "small",
      row: 1,
      scaleX: 2,
      scaleY: 3,
      scaleZ: 4,
      terminators: true,
    });

    expect(geometryOptions(layer, "flat")).toEqual({
      type: "small",
      flat: true,
      row: 1,
      rowSpacing: 0,
      characterSpacing: 0,
      scale: [2, 3, 4],
      terminators: true,
      disableCharacterShifting: false,
    });
    expect(geometryOptions(layer, "tilted").flat).toBe(false);
  });
});

describe("exportPreset", () => {
  it("refuses layers that use an uploaded texture or overlay", () => {
    expect(() => exportPreset(createLayer({ textureSource: "file" }))).toThrow(
      PresetError,
    );
    expect(() => exportPreset(createLayer({ overlaySource: "file" }))).toThrow(
      "Custom textures are not supported for presets",
    );
  });

  it("writes the resolved texture and leaves out what the source does not use", () => {
    const { type, preset } = exportPreset(
      createLayer({ text: "Hello", hue: 40, tileable: "stone" }),
    );

    expect(type).toBe(PRESET_TYPE);
    expect(preset).toMatchObject({
      fontType: "font",
      texture: "cracked",
      tileable: null,
      gradientColour0: null,
      hue: 40,
    });
    expect("text" in preset).toBe(false);
  });
});

describe("parsePreset", () => {
  const wrap = (preset: unknown, type = PRESET_TYPE) =>
    JSON.stringify({ type, preset });

  it("reads the preset out of its envelope", () => {
    expect(parsePreset(`  ${wrap({ hue: 10 })}\n`)).toEqual({ hue: 10 });
  });

  it("rejects text that is not json", () => {
    expect(() => parsePreset("{nope")).toThrow("Invalid JSON for preset data");
  });

  it("rejects json from something other than the title generator", () => {
    expect(() => parsePreset(wrap({}, "something_else"))).toThrow(
      "Invalid preset",
    );
    expect(() => parsePreset("null")).toThrow("Invalid preset");
  });

  it("rejects shape presets", () => {
    expect(() => parsePreset(wrap({ fontType: "shape" }))).toThrow(
      "Shape presets are not supported",
    );
  });
});

describe("applyPreset", () => {
  it("round trips a preset onto another layer and keeps that layer's text", async () => {
    const source = createLayer({
      text: "Source",
      font: "minecraft-ten-bold",
      baseFont: "minecraft-ten",
      fontVariant: "minecraft-ten-bold",
      texture: "smooth",
      hue: 120,
      row: 3,
      tileable: "stone",
    });
    const target = createLayer({ id: "target", text: "Target" });

    const next = await applyPreset(
      target,
      exportPreset(source).preset,
      CATALOG,
    );

    expect(next).toMatchObject({
      id: "target",
      text: "Target",
      font: "minecraft-ten-bold",
      baseFont: "minecraft-ten",
      texture: "smooth",
      hue: 120,
      row: 3,
      tileable: "cobblestone",
    });
  });

  it("falls back to Minecraft Ten when the preset's font is unknown", async () => {
    const next = await applyPreset(
      createLayer(),
      { baseFont: "unknown", texture: "bevelled_gold" },
      CATALOG,
    );

    expect(next).toMatchObject({
      font: "minecraft-ten",
      texture: "bevelled_gold",
    });
  });

  it("keeps the preset's character spacing over the font's own", async () => {
    const next = await applyPreset(
      createLayer(),
      { baseFont: "pixel", characterSpacing: 5 },
      CATALOG,
    );

    expect(next.characterSpacing).toBe(5);
  });

  it("ignores values of the wrong type and unknown textures", async () => {
    const next = await applyPreset(
      createLayer(),
      { hue: "red", texture: "missing", overlay: "scratches", variant: "gold" },
      CATALOG,
    );

    expect(next).toMatchObject({
      hue: 0,
      texture: "cracked",
      variant: null,
      overlay: "scratches",
    });
  });

  it("keeps a texture variant the font has", async () => {
    const next = await applyPreset(
      createLayer(),
      { texture: "cracked", variant: "gold" },
      CATALOG,
    );

    expect(next.variant).toBe("gold");
  });

  it("turns uploaded sources back into premade ones", async () => {
    const next = await applyPreset(
      createLayer(),
      { textureSource: "file", overlaySource: "file" },
      CATALOG,
    );

    expect(next).toMatchObject({
      textureSource: "premade",
      overlaySource: "premade",
    });
  });
});
