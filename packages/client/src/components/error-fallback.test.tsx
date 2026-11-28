import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorFallback } from "@/components/error-fallback";
import { renderWith } from "@/test/render";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ErrorFallback", () => {
  it("shows what went wrong", () => {
    renderWith(<ErrorFallback error={new Error("boom")} onReset={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeTruthy();
    expect(screen.getByText("boom")).toBeTruthy();
  });

  it("tries the page again", async () => {
    const onReset = vi.fn();
    const { user } = renderWith(
      <ErrorFallback error={null} onReset={onReset} />,
    );

    await user.click(screen.getByRole("button", { name: /Try again/ }));

    expect(onReset).toHaveBeenCalledOnce();
  });

  it("goes back to the previous page", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const { user } = renderWith(
      <ErrorFallback error={null} onReset={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: /Go back/ }));

    expect(back).toHaveBeenCalledOnce();
  });
});
