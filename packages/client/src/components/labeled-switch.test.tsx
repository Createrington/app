import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LabeledSwitch } from "@/components/labeled-switch";
import { renderWith } from "@/test/render";

describe("LabeledSwitch", () => {
  it("turns on when its label is clicked", async () => {
    const onCheckedChange = vi.fn();
    const { user } = renderWith(
      <LabeledSwitch
        id="only-online"
        checked={false}
        onCheckedChange={onCheckedChange}
        label="Online only"
      />,
    );

    await user.click(screen.getByText("Online only"));

    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("shows whether it is on", () => {
    renderWith(
      <LabeledSwitch
        id="only-online"
        checked
        onCheckedChange={vi.fn()}
        label="Online only"
      />,
    );

    expect(
      screen
        .getByRole("switch", { name: "Online only" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("does not change while it is disabled", async () => {
    const onCheckedChange = vi.fn();
    const { user } = renderWith(
      <LabeledSwitch
        id="only-online"
        checked={false}
        onCheckedChange={onCheckedChange}
        label="Online only"
        disabled
      />,
    );

    await user.click(screen.getByRole("switch", { name: "Online only" }));

    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
