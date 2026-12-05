import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PreviewSettings } from "@/features/team-tag/components/preview-settings";
import type { PreviewSettings as Settings } from "@/features/team-tag/hooks/use-preview-settings";
import { renderWith } from "@/test/render";

const SETTINGS: Settings = { guiScale: "3", backdrop: "night", rank: 0 };

function renderSettings(layout: "row" | "list") {
  const onChange = vi.fn();
  const rendered = renderWith(
    <PreviewSettings settings={SETTINGS} onChange={onChange} layout={layout} />,
  );
  return { ...rendered, onChange };
}

describe("PreviewSettings", () => {
  it("shows the chosen rank, scale and backdrop", () => {
    renderSettings("row");

    expect(
      screen.getByRole("combobox", { name: "Your rank" }).textContent,
    ).toContain("Shaft Scraper");
    expect(
      screen.getByRole("tab", { name: "3" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      screen.getByRole("tab", { name: "Night" }).getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("picks another rank", async () => {
    const { user, onChange } = renderSettings("row");

    await user.click(screen.getByRole("combobox", { name: "Your rank" }));
    await user.click(
      await screen.findByRole("option", { name: "Steam Engineer" }),
    );

    expect(onChange).toHaveBeenCalledWith({ rank: 5 });
  });

  it("picks another GUI scale", async () => {
    const { user, onChange } = renderSettings("row");

    await user.click(screen.getByRole("tab", { name: "4" }));

    expect(onChange).toHaveBeenCalledWith({ guiScale: "4" });
  });

  it("picks another backdrop", async () => {
    const { user, onChange } = renderSettings("list");

    await user.click(screen.getByRole("tab", { name: "Sunset" }));

    expect(onChange).toHaveBeenCalledWith({ backdrop: "sunset" });
  });

  it("leaves the GUI scale out of the list layout", () => {
    renderSettings("list");

    expect(screen.queryByRole("tab", { name: "4" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Metro" })).toBeTruthy();
  });
});
