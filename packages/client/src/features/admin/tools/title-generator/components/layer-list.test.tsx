import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LayerList } from "@/features/admin/tools/title-generator/components/layer-list";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import { createLayer } from "@/features/admin/tools/title-generator/engine/settings";
import type { TitleLayer } from "@/features/admin/tools/title-generator/engine/types";
import { renderWith } from "@/test/render";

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
  tileables: [],
};

const TOP = createLayer({ id: "top", text: "Minecraft" });
const BOTTOM = createLayer({ id: "bottom", text: "  ", type: "bottom" });

function setup(layers: TitleLayer[] = [TOP, BOTTOM]) {
  const handlers = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onDuplicate: vi.fn(),
    onRemove: vi.fn(),
    onMove: vi.fn(),
  };
  const rendered = renderWith(
    <LayerList
      layers={layers}
      selectedId="top"
      catalog={CATALOG}
      {...handlers}
    />,
  );
  return { ...rendered, ...handlers };
}

function rowOf(name: string | RegExp) {
  const select = screen.getByRole("button", { name });
  return within(select.parentElement as HTMLElement);
}

describe("LayerList", () => {
  it("lists every text with its placement and font", () => {
    setup();

    expect(
      screen.getByRole("button", { name: /^Minecraft\s*Top\s*Minecraft Ten$/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: /^Untitled text\s*Bottom\s*Minecraft Ten$/,
      }),
    ).toBeTruthy();
  });

  it("shows the font id while the fonts are still loading", () => {
    renderWith(
      <LayerList
        layers={[TOP]}
        selectedId="top"
        catalog={undefined}
        onSelect={vi.fn()}
        onAdd={vi.fn()}
        onDuplicate={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: /^Minecraft\s*Top\s*minecraft-ten$/ }),
    ).toBeTruthy();
  });

  it("selects a text when it is clicked", async () => {
    const { user, onSelect } = setup();

    await user.click(screen.getByRole("button", { name: /Untitled text/ }));

    expect(onSelect).toHaveBeenCalledWith("bottom");
  });

  it("only lets a text move in a direction it has room for", async () => {
    const { user, onMove } = setup();
    const top = rowOf(/^Minecraft/);
    const bottom = rowOf(/Untitled text/);

    expect(top.getByRole("button", { name: "Move up" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(bottom.getByRole("button", { name: "Move down" })).toHaveProperty(
      "disabled",
      true,
    );
    await user.click(top.getByRole("button", { name: "Move down" }));
    await user.click(bottom.getByRole("button", { name: "Move up" }));

    expect(onMove.mock.calls).toEqual([
      ["top", 1],
      ["bottom", -1],
    ]);
  });

  it("duplicates and deletes the text on that row", async () => {
    const { user, onDuplicate, onRemove } = setup();
    const bottom = rowOf(/Untitled text/);

    await user.click(bottom.getByRole("button", { name: "Duplicate" }));
    await user.click(bottom.getByRole("button", { name: "Delete" }));

    expect(onDuplicate).toHaveBeenCalledWith("bottom");
    expect(onRemove).toHaveBeenCalledWith("bottom");
  });

  it("will not delete the only text", () => {
    setup([TOP]);

    expect(screen.getByRole("button", { name: "Delete" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("adds a text of the picked placement", async () => {
    const { user, onAdd } = setup();

    await user.click(screen.getByRole("button", { name: "Add text" }));
    await user.click(
      await screen.findByRole("menuitem", { name: /^Small\s*A subtitle/ }),
    );

    expect(onAdd).toHaveBeenCalledWith("small");
  });
});
