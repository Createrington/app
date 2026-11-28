import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { renderHookWith } from "@/test/render";

function controllableMedia(initial: boolean) {
  const listeners = new Set<() => void>();
  const state = { matches: initial, queries: [] as string[] };
  vi.stubGlobal("matchMedia", (query: string) => {
    state.queries.push(query);
    return {
      get matches() {
        return state.matches;
      },
      media: query,
      addEventListener: (_: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) =>
        listeners.delete(listener),
    };
  });
  return {
    state,
    listeners,
    change(matches: boolean) {
      state.matches = matches;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

describe("useIsMobile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads the narrow screen query", () => {
    const media = controllableMedia(true);

    const { result } = renderHookWith(() => useIsMobile());

    expect(result.current).toBe(true);
    expect(media.state.queries).toContain("(width < 48rem)");
  });

  it("follows the window as it crosses the breakpoint and stops listening on unmount", () => {
    const media = controllableMedia(false);
    const { result, unmount } = renderHookWith(() => useIsMobile());
    expect(result.current).toBe(false);

    media.change(true);
    expect(result.current).toBe(true);

    unmount();
    expect(media.listeners.size).toBe(0);
  });
});
