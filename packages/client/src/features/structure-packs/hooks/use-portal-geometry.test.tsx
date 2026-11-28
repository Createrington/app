import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PORTAL_BLOCK_SIZE,
  usePortalGeometry,
} from "@/features/structure-packs/hooks/use-portal-geometry";
import { renderHookWith } from "@/test/render";

const INITIAL = { w: window.innerWidth, h: window.innerHeight };

function resizeTo(w: number, h: number) {
  Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
  Object.defineProperty(window, "innerHeight", {
    value: h,
    configurable: true,
  });
}

afterEach(() => {
  resizeTo(INITIAL.w, INITIAL.h);
});

describe("usePortalGeometry", () => {
  it("scales the portal interior to cover the whole viewport", () => {
    resizeTo(1440, 900);
    const { result } = renderHookWith(() => usePortalGeometry(null));

    const scale = Math.max(
      1440 / (2 * PORTAL_BLOCK_SIZE),
      900 / (3 * PORTAL_BLOCK_SIZE),
    );
    expect(result.current.target.scale).toBe(scale);
    expect(result.current.target.left).toBe(
      720 - 2 * PORTAL_BLOCK_SIZE * scale,
    );
    expect(result.current.target.top).toBe(
      450 - 2.5 * PORTAL_BLOCK_SIZE * scale,
    );
    expect(result.current.sourceRect).toBeNull();
    expect(result.current.ambient).toBe(false);
  });

  it("uses the ambient portal below the large breakpoint", () => {
    resizeTo(800, 900);
    const { result } = renderHookWith(() => usePortalGeometry(null));

    expect(result.current.ambient).toBe(true);
  });

  it("measures the source again when the window resizes", () => {
    resizeTo(1440, 900);
    const getSourceRect = vi.fn(() => new DOMRect(10, 20, 288, 360));
    const { result } = renderHookWith(() => usePortalGeometry(getSourceRect));
    expect(result.current.sourceRect?.left).toBe(10);
    const measured = getSourceRect.mock.calls.length;

    act(() => {
      resizeTo(900, 700);
      window.dispatchEvent(new Event("resize"));
    });

    expect(getSourceRect.mock.calls.length).toBeGreaterThan(measured);
    expect(result.current.ambient).toBe(true);
  });
});
