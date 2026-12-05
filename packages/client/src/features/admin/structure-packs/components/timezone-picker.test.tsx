import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TimezonePicker } from "@/features/admin/structure-packs/components/timezone-picker";
import { ADMIN, renderWith } from "@/test/render";

const SEARCH = "Europe/Prague, America/New_York…";

describe("TimezonePicker", () => {
  it("offers UTC and closes after a zone is picked", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <TimezonePicker value="Europe/Prague" onChange={onChange} />,
      { user: ADMIN },
    );

    const trigger = screen.getByRole("combobox");
    await user.click(trigger);
    await user.type(await screen.findByPlaceholderText(SEARCH), "UTC");
    await user.click(await screen.findByRole("option", { name: "UTC" }));

    expect(onChange).toHaveBeenCalledWith("UTC");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps a saved zone this browser does not know in the list", async () => {
    const { user } = renderWith(
      <TimezonePicker value="Mars/Olympus_Mons" onChange={vi.fn()} />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("combobox"));
    await user.type(await screen.findByPlaceholderText(SEARCH), "Mars");

    expect(
      await screen.findByRole("option", { name: "Mars/Olympus_Mons" }),
    ).toBeTruthy();
  });

  it("says when no zone matches the search", async () => {
    const { user } = renderWith(
      <TimezonePicker value="UTC" onChange={vi.fn()} />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("combobox"));
    await user.type(await screen.findByPlaceholderText(SEARCH), "qqqq");

    expect(await screen.findByText("No matching timezone.")).toBeTruthy();
  });
});
