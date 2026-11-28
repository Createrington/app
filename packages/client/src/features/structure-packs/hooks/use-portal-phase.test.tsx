import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CARDS_FADE_MS,
  RAMP_MS,
  SCALE_MS,
  usePortalPhase,
} from "@/features/structure-packs/hooks/use-portal-phase";
import { renderHookWith } from "@/test/render";

const FRAME_MS = 16;

function renderPhase(open: boolean, ambient = false) {
  const onReblurring = vi.fn();
  const hook = renderHookWith(() =>
    usePortalPhase(open, ambient, onReblurring),
  );
  return { ...hook, onReblurring };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePortalPhase", () => {
  it("stays closed until the portal opens", () => {
    const { result } = renderPhase(false);

    advance(5_000);

    expect(result.current).toBe("closed");
  });

  it("walks from entering to open on the desktop timings", () => {
    const { result } = renderPhase(true);

    expect(result.current).toBe("entering");
    advance(FRAME_MS);
    expect(result.current).toBe("unblurring");
    advance(FRAME_MS);
    expect(result.current).toBe("scaling");
    advance(SCALE_MS);
    expect(result.current).toBe("open");
    advance(10_000);
    expect(result.current).toBe("open");
  });

  it("holds the hero fade longer on a phone-sized ambient portal", () => {
    const { result } = renderPhase(true, true);

    advance(FRAME_MS);
    expect(result.current).toBe("entering");
    advance(RAMP_MS);
    expect(result.current).toBe("unblurring");
  });

  it("closes back down and tells the page when it starts to reblur", () => {
    let open = true;
    const onReblurring = vi.fn();
    const { result, rerender } = renderHookWith(() =>
      usePortalPhase(open, false, onReblurring),
    );
    advance(FRAME_MS);
    advance(FRAME_MS);
    advance(SCALE_MS);
    expect(result.current).toBe("open");

    open = false;
    rerender();
    expect(result.current).toBe("closing");
    advance(CARDS_FADE_MS);
    expect(result.current).toBe("shrinking");
    expect(onReblurring).not.toHaveBeenCalled();
    advance(SCALE_MS);
    expect(result.current).toBe("reblurring");
    expect(onReblurring).toHaveBeenCalledOnce();
    advance(FRAME_MS);
    expect(result.current).toBe("closed");
  });

  it("starts closing when the portal is shut mid-zoom", () => {
    let open = true;
    const { result, rerender } = renderHookWith(() =>
      usePortalPhase(open, false),
    );
    advance(FRAME_MS);
    advance(FRAME_MS);
    expect(result.current).toBe("scaling");

    open = false;
    rerender();

    expect(result.current).toBe("closing");
  });
});
