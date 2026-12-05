import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TextTab } from "@/features/admin/tools/title-generator/components/text-tab";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import { createLayer } from "@/features/admin/tools/title-generator/engine/settings";
import type {
  TitleFont,
  TitleLayer,
} from "@/features/admin/tools/title-generator/engine/types";
import type { LayerUpdate } from "@/features/admin/tools/title-generator/hooks/use-title-project";
import { fails, type Answers } from "@/test/backend";
import { renderWith } from "@/test/render";

const REPO = "ewanhowell5195/MinecraftTitleGenerator";
const REVISION = "ebc3f4187f5be57e4c25ea3cd9b0b350eceb996a";
const GITHUB = `GET /${REPO}/${REVISION}`;
const JSDELIVR = `GET /gh/${REPO}@${REVISION}`;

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
    "minecraft-ten": font("minecraft-ten", { name: "Minecraft Ten" }),
    pixel: font("pixel", {
      name: "Pixel",
      variants: ["pixel-bold"],
      characterSpacing: 1,
    }),
    "pixel-bold": font("pixel-bold", { name: "Pixel Bold", baseFont: "pixel" }),
    blocky: font("blocky", { name: "Blocky" }),
  },
  baseFonts: ["minecraft-ten", "pixel", "blocky"],
  tileables: [],
};

const CHARACTERS = { m: [], i: [], n: [], e: [] };

const ANSWERS: Answers = {
  [`${GITHUB}/fonts/minecraft-ten/characters.json`]: CHARACTERS,
  [`${GITHUB}/fonts/pixel/characters.json`]: CHARACTERS,
  [`${GITHUB}/fonts/pixel/textures.json`]: {
    textures: { flat: {}, smooth: {} },
  },
  [`${GITHUB}/fonts/pixel-bold/characters.json`]: CHARACTERS,
  [`${GITHUB}/fonts/pixel-bold/textures.json`]: { textures: { flat: {} } },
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
    <TextTab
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

function setup(layer: Partial<TitleLayer> = {}, answers: Answers = ANSWERS) {
  const onChange = vi.fn<(update: LayerUpdate) => void>();
  const rendered = renderWith(
    <Editable
      initial={createLayer({ text: "Mine", ...layer })}
      onChange={onChange}
    />,
    { answers },
  );
  return { ...rendered, onChange };
}

describe("TextTab", () => {
  it("edits the text", async () => {
    const { user, onChange } = setup();

    await user.type(screen.getByPlaceholderText("Minecraft"), "!");

    expect(onChange).toHaveBeenLastCalledWith({ text: "Mine!" });
  });

  it("names the characters the font will skip", async () => {
    setup({ text: "Mine A? A" });

    expect(
      await screen.findByText("Not in this font, skipped: A ?"),
    ).toBeTruthy();
  });

  it("switches to another font with its own textures and spacing", async () => {
    const { user, onChange } = setup();

    await user.click(screen.getByRole("button", { name: /^Pixel/ }));

    await vi.waitFor(() =>
      expect(onChange).toHaveBeenCalledWith({
        font: "pixel",
        baseFont: "pixel",
        fontVariant: null,
        texture: "smooth",
        variant: null,
        overlay: "none",
        characterSpacing: 1,
      }),
    );
  });

  it("offers the variants of a font that has them", async () => {
    const { user, onChange } = setup({ font: "pixel", baseFont: "pixel" });

    expect(screen.getByText("Font Variant")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Pixel Bold/ }));

    await vi.waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          font: "pixel-bold",
          baseFont: "pixel",
          fontVariant: "pixel-bold",
        }),
      ),
    );
  });

  it("says so when a font's textures cannot be loaded", async () => {
    const { user, onChange } = setup(
      {},
      {
        ...ANSWERS,
        [`${GITHUB}/fonts/blocky/textures.json`]: fails("NOT_FOUND"),
        [`${JSDELIVR}/fonts/blocky/textures.json`]: fails("NOT_FOUND"),
      },
    );

    await user.click(screen.getByRole("button", { name: /^Blocky/ }));

    expect(
      await screen.findByText("Unable to load that font's textures"),
    ).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("moves the text to another placement and row", async () => {
    const { user, onChange } = setup();

    await user.click(screen.getByRole("tab", { name: "Small" }));
    const row = screen.getByRole("spinbutton", { name: "Row" });
    await user.clear(row);
    await user.type(row, "2");

    expect(onChange).toHaveBeenCalledWith({ type: "small" });
    expect(onChange).toHaveBeenLastCalledWith({ row: 2 });
  });
});
