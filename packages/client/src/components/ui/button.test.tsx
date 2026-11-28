import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { renderWith } from "@/test/render";

describe("Button", () => {
  it("runs its click handler", async () => {
    const onClick = vi.fn();
    const { user } = renderWith(<Button onClick={onClick}>Save</Button>);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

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

  it("renders as its child element when asked to", () => {
    renderWith(
      <Button asChild>
        <a href="/rules">Rules</a>
      </Button>,
    );

    expect(
      screen.getByRole("link", { name: "Rules" }).getAttribute("href"),
    ).toBe("/rules");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
