import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useViewMode } from "@/features/workshop/hooks/use-view-mode";
import { renderHookWith } from "@/test/render";

function memoryStorage(seed: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(seed));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

function screenWidth(mobile: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: mobile,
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
    vi.stubGlobal("localStorage", memoryStorage());
    const { result } = renderHookWith(() => useViewMode("view"));

    expect(result.current[0]).toBe("list");
  });

  it("remembers the grid the player picked last time", () => {
    vi.stubGlobal("localStorage", memoryStorage({ view: "grid" }));
    const { result } = renderHookWith(() => useViewMode("view"));

    expect(result.current[0]).toBe("grid");
  });

  it("stores a change of view", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    const { result } = renderHookWith(() => useViewMode("view"));

    act(() => result.current[1]("grid"));

    expect(result.current[0]).toBe("grid");
    expect(storage.getItem("view")).toBe("grid");
  });

  it("always shows the grid on a phone", () => {
    screenWidth(true);
    vi.stubGlobal("localStorage", memoryStorage());
    const { result } = renderHookWith(() => useViewMode("view"));

    act(() => result.current[1]("list"));

    expect(result.current[0]).toBe("grid");
  });
});
