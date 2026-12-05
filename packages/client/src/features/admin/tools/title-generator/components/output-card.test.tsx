import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OutputCard } from "@/features/admin/tools/title-generator/components/output-card";
import { DEFAULT_OUTPUT } from "@/features/admin/tools/title-generator/engine/settings";
import type { OutputSettings } from "@/features/admin/tools/title-generator/engine/types";
import { renderWith } from "@/test/render";

function Editable({
  initial,
  onChange,
}: {
  initial: OutputSettings;
  onChange: (patch: Partial<OutputSettings>) => void;
}) {
  const [output, setOutput] = useState(initial);
  return (
    <OutputCard
      output={output}
      onChange={(patch) => {
        onChange(patch);
        setOutput((current) => ({ ...current, ...patch }));
      }}
    />
  );
}

function setup(output: Partial<OutputSettings> = {}) {
  const onChange = vi.fn();
  const rendered = renderWith(
    <Editable initial={{ ...DEFAULT_OUTPUT, ...output }} onChange={onChange} />,
  );
  return { ...rendered, onChange };
}

describe("OutputCard", () => {
  it("picks another layout from the list", async () => {
    const { user, onChange } = setup();

    expect(screen.getByText("Cropped tightly to the title.")).toBeTruthy();
    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Square" }));

    expect(onChange).toHaveBeenCalledWith({ mode: "square" });
  });

  it("asks for a width and height only in the custom layout", async () => {
    const { user, onChange } = setup({ mode: "custom" });

    const width = screen.getByRole("spinbutton", { name: "Width" });
    await user.clear(width);
    await user.type(width, "800");

    expect(onChange).toHaveBeenLastCalledWith({ resolutionWidth: 800 });
    expect(screen.getByRole("spinbutton", { name: "Height" })).toBeTruthy();
  });

  it("offers the texture modes and no background for the Minecraft layout", async () => {
    const { user, onChange } = setup({ mode: "minecraft" });

    expect(
      screen.queryByRole("switch", { name: "Background colour" }),
    ).toBeNull();
    const [, textureMode] = screen.getAllByRole("combobox");
    await user.click(textureMode);
    await user.click(
      await screen.findByRole("option", { name: "Mojang Studios texture" }),
    );

    expect(onChange).toHaveBeenCalledWith({ minecraftMode: "mojang" });
  });

  it("leaves out the background for the Createrington tile", () => {
    setup({ mode: "createrington" });

    expect(
      screen.queryByRole("switch", { name: "Background colour" }),
    ).toBeNull();
    expect(screen.queryByRole("spinbutton", { name: "Padding" })).toBeNull();
  });

  it("turns on a background colour", async () => {
    const { user, onChange } = setup();

    expect(screen.queryByRole("textbox", { name: "Colour" })).toBeNull();
    await user.click(screen.getByRole("switch", { name: "Background colour" }));

    expect(onChange).toHaveBeenCalledWith({ backgroundColourEnabled: true });
    expect(screen.getByRole("textbox", { name: "Colour" })).toBeTruthy();
  });

  it("shows the bottom colour once the gradient is on", async () => {
    const { user, onChange } = setup({
      backgroundColourEnabled: true,
      backgroundColour2Enabled: true,
    });

    const bottom = screen.getByRole("textbox", { name: "Bottom colour" });
    await user.clear(bottom);
    await user.type(bottom, "abcdef");

    expect(onChange).toHaveBeenLastCalledWith({ backgroundColour2: "#abcdef" });
  });

  it("adds a # to a colour typed without one", async () => {
    const { user, onChange } = setup({ backgroundColourEnabled: true });

    const colour = screen.getByRole("textbox", { name: "Colour" });
    await user.clear(colour);
    await user.type(colour, "123");

    expect(onChange).toHaveBeenLastCalledWith({ backgroundColour: "#123" });
    expect((colour as HTMLInputElement).value).toBe("#123");
  });

  it("sets the padding", async () => {
    const { user, onChange } = setup();

    const padding = screen.getByRole("spinbutton", { name: "Padding" });
    await user.clear(padding);
    await user.type(padding, "40");

    expect(onChange).toHaveBeenLastCalledWith({ padding: 40 });
  });
});
