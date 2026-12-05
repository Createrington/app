import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SettingsTab } from "@/features/admin/tools/title-generator/components/settings-tab";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import { createLayer } from "@/features/admin/tools/title-generator/engine/settings";
import type { TitleFont } from "@/features/admin/tools/title-generator/engine/types";
import { renderWith } from "@/test/render";

function setup(font: Partial<TitleFont> = {}) {
  const catalog: Catalog = {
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
        ...font,
      },
    },
    baseFonts: ["minecraft-ten"],
    tileables: [],
  };
  const onChange = vi.fn();
  const rendered = renderWith(
    <SettingsTab
      layer={createLayer({ text: "Title" })}
      catalog={catalog}
      onChange={onChange}
    />,
  );
  return { ...rendered, onChange };
}

describe("SettingsTab", () => {
  it("scales the text on one axis", async () => {
    const { user, onChange } = setup();

    const y = screen.getByRole("spinbutton", { name: "Y" });
    await user.clear(y);
    await user.type(y, "2");

    expect(onChange).toHaveBeenLastCalledWith({ scaleY: 2 });
  });

  it("turns line terminators on for fonts that leave them optional", async () => {
    const { user, onChange } = setup();

    await user.click(screen.getByRole("switch", { name: "Line terminators" }));

    expect(onChange).toHaveBeenCalledWith({ terminators: true });
  });

  it("offers to turn character shifting off for fonts that shift letters", async () => {
    const { user, onChange } = setup({ shifts: { tj: 8 } });

    await user.click(
      screen.getByRole("switch", { name: "Disable character shifting" }),
    );

    expect(onChange).toHaveBeenCalledWith({ disableCharacterShifting: true });
  });

  it("has no character options for a font that forces terminators and never shifts", () => {
    setup({ forcedTerminators: true });

    expect(screen.queryAllByRole("switch")).toHaveLength(0);
  });
});
