import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useToastActions } from "@/hooks/use-toast";
import { renderHookWith } from "@/test/render";

describe("useToastActions", () => {
  it("shows a one line toast from just a description", async () => {
    const { result } = renderHookWith(() => useToastActions());

    act(() => void result.current.info("Saved"));

    expect(await screen.findByText("Saved")).toBeTruthy();
  });

  it("puts the title on top and the description beneath it", async () => {
    const { result } = renderHookWith(() => useToastActions());

    act(() => void result.current.warning("Server restarts in 5m", "Heads up"));

    expect(await screen.findByText("Heads up")).toBeTruthy();
    expect(screen.getByText("Server restarts in 5m")).toBeTruthy();
  });

  it("keeps the same actions between renders", () => {
    const { result, rerender } = renderHookWith(() => useToastActions());
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});
