import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const GITHUB = "https://raw.githubusercontent.com/";
const JSDELIVR = "https://cdn.jsdelivr.net/";

type Host = "github" | "jsdelivr";

const FONTS = [
  {
    id: "pixel",
    name: "Pixel",
    shifts: { ab: 1 },
    variants: [{ id: "pixel-bold" }, { id: "pixel-wide", shifts: "inherit" }],
  },
  { id: "circle", type: "shape" },
];

const TILEABLES = {
  cobblestone: {},
  mossy_stone: {
    name: "Mossy",
    author: "Someone",
    path: "custom",
    variants: { cracked: {} },
  },
};

let down: Host[] = [];
let files: Record<string, unknown> = {};
let requests: string[] = [];

function hostOf(url: string): Host {
  return url.startsWith(GITHUB) ? "github" : "jsdelivr";
}

async function load() {
  vi.resetModules();
  return import("@/features/admin/tools/title-generator/engine/assets");
}

beforeEach(() => {
  down = [];
  requests = [];
  files = { "fonts.json": FONTS, "tileables.json": TILEABLES };
  vi.stubGlobal("fetch", (url: string) => {
    requests.push(url);
    const host = hostOf(url);
    if (down.includes(host)) {
      return host === "github"
        ? Promise.reject(new TypeError("Failed to fetch"))
        : Promise.resolve(new Response(null, { status: 503 }));
    }
    const path = Object.keys(files).find((name) => url.endsWith(`/${name}`));
    return Promise.resolve(
      path
        ? new Response(JSON.stringify(files[path]), { status: 200 })
        : new Response(null, { status: 404 }),
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("titleCase", () => {
  it("turns ids into readable names", async () => {
    const { titleCase } = await load();

    expect(titleCase("bevelled_gold")).toBe("Bevelled Gold");
    expect(titleCase("minecraft-ten")).toBe("Minecraft Ten");
  });
});

describe("asset paths", () => {
  it("points at the variant's image when there is one", async () => {
    const { texturePath, overlayPath, thumbnailPath, fontOverlayPath } =
      await load();

    expect(texturePath("ten", "cracked", null)).toBe(
      "fonts/ten/textures/cracked.png",
    );
    expect(texturePath("ten", "cracked", "gold")).toBe(
      "fonts/ten/textures/gold.png",
    );
    expect(overlayPath("ten", "dirt")).toBe("fonts/ten/overlays/dirt.png");
    expect(thumbnailPath("ten", "flat")).toBe("fonts/ten/thumbnails/flat.png");
    expect(fontOverlayPath("ten")).toBe("fonts/ten/textures/overlay.png");
  });

  it("files a tileable under its folder and a variant under its own folder", async () => {
    const { tileablePath } = await load();
    const tileable = {
      id: "stone",
      name: "Stone",
      author: "Mojang",
      path: "minecraft",
      variants: { mossy: { name: "Mossy", path: "extra" } },
    };

    expect(tileablePath(tileable, null)).toBe("tileables/minecraft/stone.png");
    expect(tileablePath(tileable, "mossy")).toBe("tileables/extra/mossy.png");
    expect(tileablePath({ ...tileable, path: "" }, null)).toBe(
      "tileables/stone.png",
    );
  });
});

describe("loadCatalog", () => {
  it("adds Minecraft Ten with its metrics when the list leaves it out", async () => {
    const { loadCatalog } = await load();

    const catalog = await loadCatalog();

    expect(catalog.baseFonts).toEqual(["minecraft-ten", "pixel"]);
    expect(catalog.fonts["minecraft-ten"]).toMatchObject({
      name: "Minecraft Ten",
      height: 44,
      border: 266,
      terminatorSpace: true,
      baseFont: "minecraft-ten",
      variants: [],
    });
    expect(catalog.fonts["minecraft-ten"].shifts?.tj).toBe(8);
  });

  it("lists variants under their base font and lets them inherit its shifts on request", async () => {
    const { loadCatalog } = await load();

    const { fonts } = await loadCatalog();

    expect(fonts.pixel).toMatchObject({
      variants: ["pixel-bold", "pixel-wide"],
      textureWidth: 1000,
      textureHeight: 320,
    });
    expect(fonts["pixel-bold"]).toMatchObject({
      name: "Pixel Bold",
      baseFont: "pixel",
      variants: [],
    });
    expect(fonts["pixel-bold"].shifts).toBeUndefined();
    expect(fonts["pixel-wide"].shifts).toEqual({ ab: 1 });
  });

  it("leaves out shape fonts", async () => {
    const { loadCatalog } = await load();

    const { fonts, baseFonts } = await loadCatalog();

    expect(Object.keys(fonts).sort()).toEqual([
      "minecraft-ten",
      "pixel",
      "pixel-bold",
      "pixel-wide",
    ]);
    expect(baseFonts).toHaveLength(2);
  });

  it("fills in tileable names, authors and variant folders", async () => {
    const { loadCatalog } = await load();

    const { tileables } = await loadCatalog();

    expect(tileables).toEqual([
      {
        id: "cobblestone",
        name: "Cobblestone",
        author: "Mojang",
        category: undefined,
        path: "minecraft",
        variants: undefined,
      },
      {
        id: "mossy_stone",
        name: "Mossy",
        author: "Someone",
        category: undefined,
        path: "custom",
        variants: { cracked: { name: "Cracked", path: "custom" } },
      },
    ]);
  });

  it("switches to jsDelivr when GitHub cannot be reached and stays there", async () => {
    down = ["github"];
    const { loadCatalog, assetUrl } = await load();

    await loadCatalog();
    requests = [];
    await loadCatalog();

    expect(assetUrl("fonts.json").startsWith(JSDELIVR)).toBe(true);
    expect(requests.every((url) => hostOf(url) === "jsdelivr")).toBe(true);
  });

  it("fails when neither host answers", async () => {
    down = ["github", "jsdelivr"];
    const { loadCatalog } = await load();

    await expect(loadCatalog()).rejects.toThrow("Unable to load fonts.json");
  });
});

describe("loadFontTextures", () => {
  it("names textures and puts a None overlay first", async () => {
    files["fonts/pixel/textures.json"] = {
      textures: {
        flat: {},
        bevelled_gold: { author: "Ewan", variants: { dark_gold: {} } },
      },
      overlays: { scratches: { name: "Scratched" } },
    };
    const { loadFontTextures } = await load();

    const textures = await loadFontTextures("pixel");

    expect(textures.textures).toEqual([
      { id: "flat", name: "Flat", variants: undefined },
      {
        id: "bevelled_gold",
        name: "Bevelled Gold",
        author: "Ewan",
        variants: { dark_gold: { name: "Dark Gold" } },
      },
    ]);
    expect(textures.overlays).toEqual([
      { id: "none", name: "None" },
      { id: "scratches", name: "Scratched" },
    ]);
  });

  it("asks again after a failed load instead of keeping the failure", async () => {
    const { loadFontTextures } = await load();

    await expect(loadFontTextures("pixel")).rejects.toThrow();
    files["fonts/pixel/textures.json"] = { textures: { flat: {} } };

    expect((await loadFontTextures("pixel")).textures).toHaveLength(1);
  });
});

describe("loadCharacters", () => {
  it("loads a font's characters once and reuses them", async () => {
    files["fonts/pixel/characters.json"] = { a: [] };
    const { loadCharacters } = await load();

    await loadCharacters("pixel");
    await loadCharacters("pixel");

    expect(
      requests.filter((url) => url.endsWith("characters.json")),
    ).toHaveLength(1);
  });
});
