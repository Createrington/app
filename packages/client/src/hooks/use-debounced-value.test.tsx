import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { renderHookWith } from "@/test/render";

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes the value through once typing pauses for the delay", () => {
    let value = "st";
    const { result, rerender } = renderHookWith(() => useDebouncedValue(value));

    value = "ste";
    rerender();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    value = "steve";
    rerender();
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe("st");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe("steve");
  });

  it("uses the given delay", () => {
    let value = 1;
    const { result, rerender } = renderHookWith(() =>
      useDebouncedValue(value, 50),
    );

    value = 2;
    rerender();
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(result.current).toBe(2);
  });
});
