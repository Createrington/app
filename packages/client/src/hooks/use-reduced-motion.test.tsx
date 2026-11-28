import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
import { renderHookWith } from "@/test/render";

describe("useReducedMotion", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("follows the reduced motion setting as it changes", () => {
    const listeners = new Set<() => void>();
    let matches = false;
    const queries: string[] = [];
    vi.stubGlobal("matchMedia", (query: string) => {
      queries.push(query);
      return {
        get matches() {
          return matches;
        },
        addEventListener: (_: string, listener: () => void) =>
          listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) =>
          listeners.delete(listener),
      };
    });

    const { result, unmount } = renderHookWith(() => useReducedMotion());
    expect(result.current).toBe(false);

    matches = true;
    act(() => listeners.forEach((listener) => listener()));
    expect(result.current).toBe(true);
    expect(new Set(queries)).toEqual(new Set([REDUCED_MOTION_QUERY]));

    unmount();
    expect(listeners.size).toBe(0);
  });
});
