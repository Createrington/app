import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCountdown } from "@/hooks/use-countdown";
import { renderHookWith } from "@/test/render";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function inFuture(ms: number): string {
  return new Date(NOW.getTime() + ms).toISOString();
}

describe("useCountdown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is empty without a target", () => {
    const { result } = renderHookWith(() => useCountdown(null));

    expect(result.current).toBeNull();
  });

  it.each([
    ["2d 3h 4m", 2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND],
    ["5h 0m", 5 * HOUR + 30 * SECOND],
    ["4m 9s", 4 * MINUTE + 9 * SECOND],
    ["42s", 42 * SECOND],
  ])("shows %s", (label, ms) => {
    const { result } = renderHookWith(() => useCountdown(inFuture(ms)));

    expect(result.current).toBe(label);
  });

  it("says Ended once the target has passed", () => {
    const { result } = renderHookWith(() => useCountdown(inFuture(-SECOND)));

    expect(result.current).toBe("Ended");
  });

  it("ticks every second under an hour and reaches Ended", () => {
    const { result } = renderHookWith(() => useCountdown(inFuture(2500)));
    expect(result.current).toBe("2s");

    act(() => {
      vi.advanceTimersByTime(501);
    });
    expect(result.current).toBe("1s");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe("0s");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe("Ended");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("only wakes up once a minute while more than an hour is left", () => {
    const { result } = renderHookWith(() =>
      useCountdown(inFuture(2 * HOUR + 30 * SECOND)),
    );
    expect(result.current).toBe("2h 0m");

    act(() => {
      vi.advanceTimersByTime(30 * SECOND);
    });
    expect(result.current).toBe("2h 0m");

    act(() => {
      vi.advanceTimersByTime(2 * SECOND);
    });
    expect(result.current).toBe("1h 59m");
  });
});
