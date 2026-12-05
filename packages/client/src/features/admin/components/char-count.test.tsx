import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CharCount } from "@/features/admin/components/char-count";
import { renderWith } from "@/test/render";

describe("CharCount", () => {
  it("shows nothing for an empty value", () => {
    const { container } = renderWith(<CharCount value="" max={10} />);

    expect(container.textContent).toBe("");
  });

  it("shows nothing for a missing value", () => {
    const { container } = renderWith(<CharCount value={undefined} max={10} />);

    expect(container.textContent).toBe("");
  });

  it("shows the length against the limit", () => {
    renderWith(<CharCount value="hello" max={10} />);

    expect(screen.getByText("5/10")).toBeTruthy();
  });
});
