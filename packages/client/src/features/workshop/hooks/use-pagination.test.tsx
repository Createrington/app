import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePagination } from "@/features/workshop/hooks/use-pagination";
import { renderHookWith } from "@/test/render";

describe("usePagination", () => {
  it("shows ten more each time", () => {
    const { result } = renderHookWith(() => usePagination("steam"));
    expect(result.current.shownCount).toBe(10);

    act(() => result.current.showMore());
    act(() => result.current.showMore());

    expect(result.current.shownCount).toBe(30);
  });

  it("starts over at ten when the filters change", () => {
    let key = "steam";
    const { result, rerender } = renderHookWith(() => usePagination(key));
    act(() => result.current.showMore());

    key = "steam:Magic";
    rerender();

    expect(result.current.shownCount).toBe(10);
  });
});
