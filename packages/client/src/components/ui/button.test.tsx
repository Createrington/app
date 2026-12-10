import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { renderWith } from "@/test/render";

describe("Button", () => {
  it("is busy and cannot be clicked while it is loading", async () => {
    const onClick = vi.fn();
    const { user } = renderWith(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );

    const button = screen.getByRole<HTMLButtonElement>("button");
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();

    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("stays disabled when it was disabled and is not loading", () => {
    renderWith(<Button disabled>Save</Button>);

    const button = screen.getByRole<HTMLButtonElement>("button", {
      name: "Save",
    });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBeNull();
  });
});
