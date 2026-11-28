import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useElementSize } from "@/hooks/use-element-size";
import { renderWith } from "@/test/render";

type Resize = (
  entries: { contentRect: { width: number; height: number } }[],
) => void;

const observers: { callback: Resize; disconnected: boolean }[] = [];

class FakeResizeObserver {
  private readonly entry: { callback: Resize; disconnected: boolean };

  constructor(callback: Resize) {
    this.entry = { callback, disconnected: false };
    observers.push(this.entry);
  }

  observe() {}

  unobserve() {}

  disconnect() {
    this.entry.disconnected = true;
  }
}

function Box() {
  const { ref, size } = useElementSize<HTMLDivElement>();
  return (
    <div ref={ref} style={{ padding: "4px 10px" }}>
      {size ? `${size.width}x${size.height}` : "unmeasured"}
    </div>
  );
}

function resize(width: number, height: number) {
  act(() => observers[0]?.callback([{ contentRect: { width, height } }]));
}

describe("useElementSize", () => {
  afterEach(() => {
    observers.length = 0;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("measures the content box right away, without the padding", () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(220);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(48);

    renderWith(<Box />);

    expect(screen.getByText("200x40")).toBeTruthy();
  });

  it("follows the element as it resizes", () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    renderWith(<Box />);

    resize(320, 180);

    expect(screen.getByText("320x180")).toBeTruthy();
  });

  it("stops observing when unmounted", () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { unmount } = renderWith(<Box />);

    unmount();

    expect(observers[0]?.disconnected).toBe(true);
  });
});
