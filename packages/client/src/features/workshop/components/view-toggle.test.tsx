import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViewToggle } from "@/features/workshop/components/view-toggle";
import { renderWith } from "@/test/render";

describe("ViewToggle", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("marks the current view as pressed", () => {
    renderWith(<ViewToggle view="grid" onChange={vi.fn()} />);

    expect(
      screen
        .getByRole("button", { name: "Grid view" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "List view" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("switches the view", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(<ViewToggle view="list" onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Grid view" }));

    expect(onChange).toHaveBeenCalledWith("grid");
  });

  it("hides itself on a phone", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: true,
          media: query,
          onchange: null,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    renderWith(<ViewToggle view="list" onChange={vi.fn()} />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
