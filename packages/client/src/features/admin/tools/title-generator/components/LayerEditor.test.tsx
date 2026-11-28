import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LayerEditor } from "@/features/admin/tools/title-generator/components/LayerEditor";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import {
  createLayer,
  exportPreset,
} from "@/features/admin/tools/title-generator/engine/settings";
import type { TitleLayer } from "@/features/admin/tools/title-generator/engine/types";
import type { LayerUpdate } from "@/features/admin/tools/title-generator/hooks/use-title-project";
import { renderWith } from "@/test/render";

const ROOT =
  "GET /ewanhowell5195/MinecraftTitleGenerator/ebc3f4187f5be57e4c25ea3cd9b0b350eceb996a";

const ANSWERS = {
  [`${ROOT}/fonts/minecraft-ten/characters.json`]: { m: [] },
  [`${ROOT}/fonts/minecraft-ten/textures.json`]: {
    textures: { flat: {}, cracked: {}, bevelled_gold: {} },
    overlays: {},
  },
};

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
  },
  baseFonts: ["minecraft-ten"],
  tileables: [
    {
      id: "cobblestone",
      name: "Cobblestone",
      author: "Mojang",
      path: "minecraft",
    },
  ],
};

let downloads: string[] = [];

beforeEach(() => {
  downloads = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => "blob:preset");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(layer: TitleLayer) {
  const onChange = vi.fn<(update: LayerUpdate) => void>();
  const rendered = renderWith(
    <LayerEditor layer={layer} catalog={CATALOG} onChange={onChange} />,
    { answers: ANSWERS },
  );
  const applied = () => {
    const update = onChange.mock.lastCall?.[0];
    return typeof update === "function" ? update(layer) : update;
  };
  return { ...rendered, onChange, applied };
}

async function choose(
  user: ReturnType<typeof setup>["user"],
  item: string | RegExp,
) {
  await user.click(screen.getByRole("button", { name: "Presets" }));
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

describe("LayerEditor", () => {
  it("names the card after the text it edits", () => {
    setup(createLayer({ text: "  " }));

    expect(screen.getByText("Untitled text")).toBeTruthy();
  });

  it("copies the layer's preset", async () => {
    const layer = createLayer({ text: "Minecraft", hue: 30 });
    const { user } = setup(layer);

    await choose(user, "Copy preset");

    expect(await screen.findByText("Preset copied to clipboard")).toBeTruthy();
    expect(JSON.parse(await navigator.clipboard.readText())).toEqual(
      exportPreset(layer),
    );
  });

  it("explains why a layer with an uploaded texture has no preset", async () => {
    const { user } = setup(
      createLayer({ text: "Minecraft", textureSource: "file" }),
    );

    await choose(user, "Download preset");

    expect(
      await screen.findByText("Custom textures are not supported for presets"),
    ).toBeTruthy();
    expect(downloads).toEqual([]);
  });

  it("downloads the preset named after the text", async () => {
    const { user } = setup(createLayer({ text: "Rails 'n Sails" }));

    await choose(user, "Download preset");

    expect(downloads).toEqual(["rails_n_sails_preset.json"]);
  });

  it("imports a preset onto the layer and keeps its text", async () => {
    const layer = createLayer({ id: "kept", text: "Minecraft" });
    const preset = exportPreset(
      createLayer({ texture: "bevelled_gold", hue: 90 }),
    );
    const { user, applied } = setup(layer);

    await choose(user, /Import preset/);
    const dialog = await screen.findByRole("dialog", { name: "Import Preset" });
    await user.click(within(dialog).getByRole("textbox"));
    await user.paste(JSON.stringify(preset));
    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(await screen.findByText("Preset imported")).toBeTruthy();
    expect(applied()).toMatchObject({
      id: "kept",
      text: "Minecraft",
      texture: "bevelled_gold",
      hue: 90,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Import Preset" }),
      ).toBeNull(),
    );
  });

  it("resets the layer's settings but keeps its text", async () => {
    const { user, applied } = setup(
      createLayer({ id: "kept", text: "Minecraft", hue: 90, row: 2 }),
    );

    await user.click(screen.getByRole("button", { name: "Reset" }));

    expect(applied()).toMatchObject({
      id: "kept",
      text: "Minecraft",
      hue: 0,
      row: 0,
    });
  });
});
