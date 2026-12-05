import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ColoursStep } from "@/features/team-tag/components/colours-step";
import type { PlateDraft } from "@/features/team-tag/hooks/use-plate-draft";
import { renderWith } from "@/test/render";

const DRAFT: PlateDraft = {
  tag: "RAIL",
  plate: 0x2d5b8a,
  letters: 0xffe49a,
  plateFade: 0x112233,
  letterFade: 0x445566,
  plateFadeOn: false,
  letterFadeOn: false,
};

function renderStep(draft: PlateDraft = DRAFT) {
  const onChange = vi.fn();
  const rendered = renderWith(
    <ColoursStep draft={draft} onChange={onChange} />,
  );
  return { ...rendered, onChange };
}

describe("ColoursStep", () => {
  it("says when the letters read clearly on the plate", () => {
    renderStep();

    expect(screen.getByText("Reads clearly on the plate")).toBeTruthy();
  });

  it("warns when the letters are hard to read", () => {
    renderStep({ ...DRAFT, letters: 0x2d5b8b });

    expect(screen.getByText("Hard to read on this plate")).toBeTruthy();
  });

  it("swaps the plate and letter colours", async () => {
    const { user, onChange } = renderStep();

    await user.click(screen.getByRole("button", { name: "Swap" }));

    expect(onChange).toHaveBeenCalledWith({
      plate: 0xffe49a,
      letters: 0x2d5b8a,
    });
  });

  it("rolls a full set of random colours", async () => {
    const { user, onChange } = renderStep();

    await user.click(screen.getByRole("button", { name: "Random" }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        plate: expect.any(Number),
        letters: expect.any(Number),
        plateFadeOn: expect.any(Boolean),
        letterFadeOn: expect.any(Boolean),
      }),
    );
  });

  it("changes the letter colour from its hex field", async () => {
    const { user, onChange } = renderStep();
    const field = screen.getByRole("textbox", { name: "Letters hex" });

    await user.clear(field);
    await user.type(field, "000000");

    expect(onChange).toHaveBeenLastCalledWith({ letters: 0x000000 });
  });

  it("switches a fade on", async () => {
    const { user, onChange } = renderStep();

    await user.click(screen.getByRole("switch", { name: /Fade the plate/ }));

    expect(onChange).toHaveBeenCalledWith({ plateFadeOn: true });
  });

  it("only asks for a fade colour while that fade is on", () => {
    renderStep({ ...DRAFT, letterFadeOn: true });

    expect(
      screen.queryByRole("textbox", { name: "Plate fade hex" }),
    ).toBeNull();
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Letter fade hex",
      }).value,
    ).toBe("445566");
  });

  it("changes the fade colour", async () => {
    const { user, onChange } = renderStep({ ...DRAFT, plateFadeOn: true });
    const field = screen.getByRole("textbox", { name: "Plate fade hex" });

    await user.clear(field);
    await user.type(field, "abcdef");

    expect(onChange).toHaveBeenLastCalledWith({ plateFade: 0xabcdef });
  });
});
