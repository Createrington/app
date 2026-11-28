import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useSearchShortcut } from "@/features/admin/hooks/use-search-shortcut";
import { renderWith } from "@/test/render";

function Search() {
  const ref = useSearchShortcut();
  return (
    <div>
      <input aria-label="Search" ref={ref} />
      <input aria-label="Other" />
    </div>
  );
}

describe("useSearchShortcut", () => {
  it("focuses the search on ctrl+k", async () => {
    const { user } = renderWith(<Search />);

    await user.click(screen.getByRole("textbox", { name: "Other" }));
    await user.keyboard("{Control>}k{/Control}");

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Search" }),
    );
  });

  it("focuses the search on cmd+k", async () => {
    const { user } = renderWith(<Search />);

    await user.keyboard("{Meta>}K{/Meta}");

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Search" }),
    );
  });

  it("leaves the search on escape", async () => {
    const { user } = renderWith(<Search />);

    await user.click(screen.getByRole("textbox", { name: "Search" }));
    await user.keyboard("{Escape}");

    expect(document.activeElement).toBe(document.body);
  });

  it("ignores escape in another field", async () => {
    const { user } = renderWith(<Search />);
    const other = screen.getByRole("textbox", { name: "Other" });

    await user.click(other);
    await user.keyboard("{Escape}");

    expect(document.activeElement).toBe(other);
  });
});
