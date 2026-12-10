import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useViewMode } from "@/features/workshop/hooks/use-view-mode";
import { renderHookWith } from "@/test/render";

function onPhone() {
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
}

describe("useViewMode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts as a list when nothing is stored", () => {
    const { result } = renderHookWith(() => useViewMode("view"));

    expect(result.current[0]).toBe("list");
  });

  it("remembers the grid the player picked last time", () => {
    localStorage.setItem("view", "grid");
    const { result } = renderHookWith(() => useViewMode("view"));

    expect(result.current[0]).toBe("grid");
  });

  it("stores a change of view", () => {
    const { result } = renderHookWith(() => useViewMode("view"));

    act(() => result.current[1]("grid"));

    expect(result.current[0]).toBe("grid");
    expect(localStorage.getItem("view")).toBe("grid");
  });

  it("always shows the grid on a phone", () => {
    onPhone();
    const { result } = renderHookWith(() => useViewMode("view"));

    act(() => result.current[1]("list"));

    expect(result.current[0]).toBe("grid");
  });
});
