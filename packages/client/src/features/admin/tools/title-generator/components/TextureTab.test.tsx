import { useState } from "react";
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TextureTab } from "@/features/admin/tools/title-generator/components/TextureTab";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import {
  createLayer,
  DEFAULT_GRADIENT,
} from "@/features/admin/tools/title-generator/engine/settings";
import { makeTexture } from "@/features/admin/tools/title-generator/engine/texture";
import type { TitleLayer } from "@/features/admin/tools/title-generator/engine/types";
import type { LayerUpdate } from "@/features/admin/tools/title-generator/hooks/use-title-project";
import { loadImage } from "@/lib/image";
import type { Answers } from "@/test/backend";
import { renderWith } from "@/test/render";

vi.mock("@/lib/image", () => ({ loadImage: vi.fn() }));

vi.mock("@/features/admin/tools/title-generator/engine/texture", () => ({
  makeTexture: vi.fn(),
}));

const GITHUB =
  "GET /ewanhowell5195/MinecraftTitleGenerator/ebc3f4187f5be57e4c25ea3cd9b0b350eceb996a";

const CATALOG: Catalog = {
  fonts: {
    "minecraft-ten": {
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
    },
    many: {
      id: "many",
      name: "Many",
      faces: [],
      ends: [],
      height: 44,
      border: 266,
      textureWidth: 1000,
      textureHeight: 320,
      baseFont: "many",
      variants: [],
    },
  },
  baseFonts: ["minecraft-ten", "many"],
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

const MANY_TEXTURES = Object.fromEntries(
  Array.from({ length: 17 }, (_, index) => [`texture_${index}`, {}]),
);

const ANSWERS: Answers = {
  [`${GITHUB}/fonts/minecraft-ten/textures.json`]: {
    textures: {
      flat: {},
      cracked: { author: "Ewan", variants: { gold: { name: "Gold" } } },
    },
  },
  [`${GITHUB}/fonts/many/textures.json`]: {
    textures: { ...MANY_TEXTURES, bevelled_gold: {} },
  },
};

function Editable({
  initial,
  onChange,
}: {
  initial: TitleLayer;
  onChange: (update: LayerUpdate) => void;
}) {
  const [layer, setLayer] = useState(initial);
  return (
    <TextureTab
      layer={layer}
      catalog={CATALOG}
      onChange={(update) => {
        onChange(update);
        setLayer((current) =>
          typeof update === "function"
            ? update(current)
            : { ...current, ...update },
        );
      }}
    />
  );
}

function setup(layer: Partial<TitleLayer> = {}) {
  const onChange = vi.fn<(update: LayerUpdate) => void>();
  const rendered = renderWith(
    <Editable
      initial={createLayer({ text: "Title", ...layer })}
      onChange={onChange}
    />,
    { answers: ANSWERS },
  );
  return { ...rendered, onChange };
}

function fileInput() {
  return document.querySelector<HTMLInputElement>('input[type="file"]')!;
}

const PNG = new File([new Uint8Array([1, 2, 3])], "texture.png", {
  type: "image/png",
});

beforeEach(() => {
  vi.mocked(loadImage).mockReset();
  vi.mocked(makeTexture).mockReset();
});

describe("TextureTab", () => {
  it("picks a premade texture and drops the old variant", async () => {
    const { user, onChange } = setup({ variant: "gold" });

    await user.click(await screen.findByRole("button", { name: /^Flat/ }));

    expect(onChange).toHaveBeenCalledWith({ texture: "flat", variant: null });
  });

  it("offers the variants of the chosen texture", async () => {
    const { user, onChange } = setup();

    await user.click(await screen.findByRole("button", { name: /^Gold/ }));
    expect(onChange).toHaveBeenLastCalledWith({ variant: "gold" });

    const [, original] = screen.getAllByRole("button", { name: /^Cracked/ });
    await user.click(original);
    expect(onChange).toHaveBeenLastCalledWith({ variant: null });
  });

  it("only searches long texture lists", async () => {
    const { user } = setup({ font: "many", texture: "texture_0" });

    const search = await screen.findByPlaceholderText("Search...");
    expect(
      screen.getAllByRole("button", { name: /^Texture \d+/ }),
    ).toHaveLength(17);
    await user.type(search, "gold");

    expect(screen.getByRole("button", { name: /^Bevelled Gold/ })).toBeTruthy();
    expect(
      screen.queryAllByRole("button", { name: /^Texture \d+/ }),
    ).toHaveLength(0);
  });

  it("remembers the source it came from when switching to a file", async () => {
    const { user, onChange } = setup({ textureSource: "tileable" });

    await user.click(screen.getByRole("tab", { name: "File" }));
    await user.click(screen.getByRole("tab", { name: "Gradient" }));

    expect(onChange.mock.calls.map(([update]) => update)).toEqual([
      { textureSource: "file", lastTextureSource: "tileable" },
      { textureSource: "gradient", lastTextureSource: "tileable" },
    ]);
  });

  it("starts a picked tileable from its first pixel", async () => {
    const { user, onChange } = setup({
      textureSource: "tileable",
      tileableXOffset: 4,
    });

    await user.click(screen.getByRole("button", { name: /^Stone/ }));

    expect(onChange).toHaveBeenCalledWith({
      tileable: "stone",
      tileableVariant: null,
      tileableXOffset: 0,
      tileableYOffset: 0,
    });
  });

  it("offers the variants of the chosen tileable", async () => {
    const { user, onChange } = setup({ textureSource: "tileable" });

    await user.click(screen.getByRole("button", { name: /^Mossy/ }));

    expect(onChange).toHaveBeenCalledWith({
      tileableVariant: "mossy",
      tileableXOffset: 0,
      tileableYOffset: 0,
    });
  });

  it("keeps the middle gradient colours off until they are enabled", async () => {
    const { user, onChange } = setup({ textureSource: "gradient" });

    expect(screen.getByRole("textbox", { name: "Middle" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("textbox", { name: "Top" })).toHaveProperty(
      "disabled",
      false,
    );
    const [, middle] = screen.getAllByRole("switch", { name: "Enabled" });
    await user.click(middle);

    expect(onChange).toHaveBeenCalledWith({ gradientColour2Enabled: true });
    expect(screen.getByRole("textbox", { name: "Middle" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("puts the gradient colours back", async () => {
    const { user, onChange } = setup({
      textureSource: "gradient",
      gradientColour0: "#000000",
    });

    await user.click(screen.getByRole("button", { name: "Reset colours" }));

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_GRADIENT });
  });

  it("uses an upload shaped like the font texture as a full texture", async () => {
    vi.mocked(loadImage).mockResolvedValue({
      width: 1000,
      height: 320,
    } as HTMLImageElement);
    const { user, onChange } = setup({ textureSource: "file" });

    await user.upload(fileInput(), PNG);

    await vi.waitFor(() =>
      expect(onChange).toHaveBeenCalledWith({
        customTexture: expect.stringMatching(/^data:image\/png;base64,/),
        customTextureType: "texture",
      }),
    );
    expect(
      screen
        .getByRole("tab", { name: "Font texture" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("tiles any other upload across the letters", async () => {
    vi.mocked(loadImage).mockResolvedValue({
      width: 16,
      height: 16,
    } as HTMLImageElement);
    const { user, onChange } = setup({ textureSource: "file" });

    await user.upload(fileInput(), PNG);

    await vi.waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ customTextureType: "tileable" }),
      ),
    );
  });

  it("says so when an upload is not an image", async () => {
    vi.mocked(loadImage).mockRejectedValue(new Error("Failed to load image"));
    const { user, onChange } = setup({ textureSource: "file" });

    await user.upload(fileInput(), PNG);

    expect(await screen.findByText("Unable to load texture")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("removes an uploaded texture", async () => {
    const { user, onChange } = setup({
      textureSource: "file",
      customTexture: "data:image/png;base64,AA",
    });

    expect(screen.getByRole("button", { name: /Replace file/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Remove texture" }));

    expect(onChange).toHaveBeenCalledWith({ customTexture: null });
    expect(screen.getByRole("button", { name: /Select file/ })).toBeTruthy();
  });

  it("bakes the current look into an uploaded texture with plain styling", async () => {
    vi.mocked(makeTexture).mockResolvedValue({
      toDataURL: () => "data:image/png;base64,BAKED",
    } as HTMLCanvasElement);
    const { user, onChange } = setup({
      textureSource: "file",
      lastTextureSource: "gradient",
      hue: 50,
    });

    await user.click(
      screen.getByRole("button", { name: "Bake current texture into a file" }),
    );

    await vi.waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          textureSource: "file",
          customTexture: "data:image/png;base64,BAKED",
          customTextureType: "texture",
          hue: 0,
        }),
      ),
    );
    expect(
      vi.mocked(makeTexture).mock.calls[0][0].gradientColours,
    ).toHaveLength(5);
  });

  it("says so when the texture cannot be baked", async () => {
    vi.mocked(makeTexture).mockRejectedValue(new Error("Canvas failed"));
    const { user } = setup({ textureSource: "file", hue: 51 });

    await user.click(
      screen.getByRole("button", { name: "Bake current texture into a file" }),
    );

    expect(
      await screen.findByText("Unable to bake the current texture"),
    ).toBeTruthy();
  });
});
