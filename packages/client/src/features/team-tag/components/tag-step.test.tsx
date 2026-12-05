import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TagStep } from "@/features/team-tag/components/tag-step";
import type { PlateDraft } from "@/features/team-tag/hooks/use-plate-draft";
import { renderWith } from "@/test/render";

const BRASS: PlateDraft = {
  tag: "CRTN",
  plate: 0xd9a441,
  letters: 0x3b230e,
  plateFade: 0x8a5a1e,
  letterFade: 0x7a4a12,
  plateFadeOn: false,
  letterFadeOn: false,
};

function renderStep(draft: PlateDraft = BRASS) {
  const onChange = vi.fn();
  const onLoad = vi.fn();
  const rendered = renderWith(
    <TagStep draft={draft} assets={null} onChange={onChange} onLoad={onLoad} />,
  );
  return { ...rendered, onChange, onLoad };
}

describe("TagStep", () => {
  it("counts the characters still missing", () => {
    renderStep({ ...BRASS, tag: "CR" });

    expect(
      screen.getByText(
        "2 more characters: tags are exactly 4 letters or digits.",
      ),
    ).toBeTruthy();
  });

  it("uses the singular for one missing character", () => {
    renderStep({ ...BRASS, tag: "CRT" });

    expect(
      screen.getByText(
        "1 more character: tags are exactly 4 letters or digits.",
      ),
    ).toBeTruthy();
  });

  it("offers every preset and marks the one in use", () => {
    renderStep();

    const presets = [
      "Brass",
      "Copper",
      "Andesite",
      "Zinc",
      "Railway",
      "Signal",
      "Mint",
      "Obsidian",
    ];
    for (const name of presets) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(
      screen
        .getByRole("button", { name: "Brass" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.getByRole("button", { name: "Zinc" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("no longer marks a preset once a fade is on", () => {
    renderStep({ ...BRASS, plateFadeOn: true });

    expect(
      screen
        .getByRole("button", { name: "Brass" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("applies a preset and turns the fades off", async () => {
    const { user, onChange } = renderStep({ ...BRASS, letterFadeOn: true });

    await user.click(screen.getByRole("button", { name: "Railway" }));

    expect(onChange).toHaveBeenCalledWith({
      plate: 0x2d5b8a,
      letters: 0xffe49a,
      plateFadeOn: false,
      letterFadeOn: false,
    });
  });

  it("passes a loaded code up", async () => {
    const { user, onLoad } = renderStep();

    await user.click(
      screen.getByRole("button", { name: /Already have a code/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Design code" }),
      "CRP1:R:ZINC:BCC8CB:24323A{Enter}",
    );

    expect(onLoad).toHaveBeenCalledWith(
      expect.objectContaining({ tag: "ZINC", plate: 0xbcc8cb }),
    );
  });
});
