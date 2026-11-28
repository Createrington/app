import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChoiceField } from "@/components/choice-field";
import { renderWith } from "@/test/render";

const OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month", disabled: true },
] as const;

describe("ChoiceField", () => {
  it("marks the chosen option", () => {
    renderWith(
      <ChoiceField value="week" options={OPTIONS} onChange={vi.fn()} />,
    );

    expect(
      screen.getByRole("tab", { name: "Week" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      screen.getByRole("tab", { name: "Day" }).getAttribute("aria-selected"),
    ).toBe("false");
  });

  it("hands back the value of the option that was picked", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <ChoiceField value="week" options={OPTIONS} onChange={onChange} />,
    );

    await user.click(screen.getByRole("tab", { name: "Day" }));

    expect(onChange).toHaveBeenCalledWith("day");
  });

  it("does not pick a disabled option", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <ChoiceField value="week" options={OPTIONS} onChange={onChange} />,
    );

    await user.click(screen.getByRole("tab", { name: "Month" }));

    expect(onChange).not.toHaveBeenCalled();
  });
});
