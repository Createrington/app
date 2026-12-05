import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PresetImportDialog } from "@/features/admin/tools/title-generator/components/preset-import-dialog";
import { deferred } from "@/test/backend";
import { renderWith } from "@/test/render";

const PRESET = '{"type":"minecraft_title_generator_preset","preset":{}}';

function setup(onImport = vi.fn(() => Promise.resolve())) {
  const onOpenChange = vi.fn();
  const rendered = renderWith(
    <PresetImportDialog open onOpenChange={onOpenChange} onImport={onImport} />,
  );
  return { ...rendered, onImport, onOpenChange };
}

function textbox() {
  return screen.getByRole<HTMLTextAreaElement>("textbox");
}

function importButton() {
  return screen.getByRole("button", { name: /Import/ });
}

describe("PresetImportDialog", () => {
  it("keeps Import off until something is pasted", async () => {
    const { user } = setup();

    expect(importButton()).toHaveProperty("disabled", true);
    await user.type(textbox(), "   ");
    expect(importButton()).toHaveProperty("disabled", true);
  });

  it("imports the pasted preset and closes", async () => {
    const { user, onImport, onOpenChange } = setup();

    await user.click(textbox());
    await user.paste(PRESET);
    await user.click(importButton());

    expect(onImport).toHaveBeenCalledWith(PRESET);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open and shows why a preset was refused", async () => {
    const { user, onOpenChange } = setup(
      vi.fn(() => Promise.reject(new Error("Shape presets are not supported"))),
    );

    await user.click(textbox());
    await user.paste(PRESET);
    await user.click(importButton());

    expect(
      await screen.findByText("Shape presets are not supported"),
    ).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(textbox().value).toBe(PRESET);
  });

  it("turns Import off while the preset is being applied", async () => {
    const pending = deferred<void>();
    const { user, onOpenChange } = setup(vi.fn(() => pending.promise));

    await user.click(textbox());
    await user.paste(PRESET);
    await user.click(importButton());

    expect(importButton()).toHaveProperty("disabled", true);
    expect(onOpenChange).not.toHaveBeenCalled();
    pending.resolve();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("fills the box from a loaded file", async () => {
    const { user } = setup();
    const input =
      document.querySelector<HTMLInputElement>('input[type="file"]');

    await user.upload(
      input!,
      new File([PRESET], "title_preset.json", { type: "application/json" }),
    );

    await waitFor(() => expect(textbox().value).toBe(PRESET));
  });

  it("clears the box when it is closed", async () => {
    const { user, onOpenChange } = setup();

    await user.type(textbox(), "draft");
    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(textbox().value).toBe("");
  });
});
