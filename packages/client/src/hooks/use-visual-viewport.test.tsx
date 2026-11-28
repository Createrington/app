import { act } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useVisualViewport } from "@/hooks/use-visual-viewport";
import { renderHookWith } from "@/test/render";

class FakeViewport extends EventTarget {
  height = 800.4;
  offsetTop = 0;
}

function setViewport(viewport: FakeViewport | undefined) {
  Object.defineProperty(window, "visualViewport", {
    value: viewport,
    configurable: true,
  });
}

describe("useVisualViewport", () => {
  afterEach(() => {
    Reflect.deleteProperty(window, "visualViewport");
  });

  it("is null where the browser has no visual viewport", () => {
    setViewport(undefined);

    const { result } = renderHookWith(() => useVisualViewport());

    expect(result.current).toBeNull();
  });

  it("rounds the viewport and follows the keyboard opening", () => {
    const viewport = new FakeViewport();
    setViewport(viewport);
    const { result } = renderHookWith(() => useVisualViewport());
    expect(result.current).toEqual({ height: 800, offsetTop: 0 });

    viewport.height = 420.6;
    viewport.offsetTop = 12.2;
    act(() => void viewport.dispatchEvent(new Event("resize")));
    expect(result.current).toEqual({ height: 421, offsetTop: 12 });

    viewport.offsetTop = 30;
    act(() => void viewport.dispatchEvent(new Event("scroll")));
    expect(result.current).toEqual({ height: 421, offsetTop: 30 });
  });

  it("keeps the same snapshot while nothing visible changes", () => {
    const viewport = new FakeViewport();
    setViewport(viewport);
    const { result } = renderHookWith(() => useVisualViewport());
    const first = result.current;

    viewport.height = 800.2;
    act(() => void viewport.dispatchEvent(new Event("resize")));

    expect(result.current).toBe(first);
  });
});
