import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNow } from "@/hooks/use-now";
import { renderHookWith } from "@/test/render";

const START = new Date("2026-11-28T12:00:00.000Z").getTime();

describe("useNow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("moves forward once a minute by default", () => {
    const { result } = renderHookWith(() => useNow());
    expect(result.current).toBe(START);

    act(() => {
      vi.advanceTimersByTime(59_999);
    });
    expect(result.current).toBe(START);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(START + 60_000);
  });

  it("ticks at the given interval and stops when unmounted", () => {
    const { result, unmount } = renderHookWith(() => useNow(1000));

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current).toBe(START + 3000);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
