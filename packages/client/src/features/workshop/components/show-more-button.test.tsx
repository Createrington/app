import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ShowMoreButton } from "@/features/workshop/components/show-more-button";
import { renderWith } from "@/test/render";

describe("ShowMoreButton", () => {
  it("offers at most one page more", () => {
    renderWith(<ShowMoreButton remaining={25} onClick={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Show 10 more" })).toBeTruthy();
  });

  it("names the exact number left on the last page", async () => {
    const onClick = vi.fn();
    const { user } = renderWith(
      <ShowMoreButton remaining={3} onClick={onClick} />,
    );

    await user.click(screen.getByRole("button", { name: "Show 3 more" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disappears when everything is shown", () => {
    renderWith(<ShowMoreButton remaining={0} onClick={vi.fn()} />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
